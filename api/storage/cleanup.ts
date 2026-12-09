import { createClient } from '@supabase/supabase-js';
import { timingSafeEqual } from 'node:crypto';
import { Req, Res, guard } from '../_lib/bff';

interface QueueRow {
  id: number;
  bucket_id: string;
  object_path: string;
}

const BATCH_SIZE = 100;
const MAX_BROWSER_BATCHES = 3;
const MAX_CRON_BATCHES = 10;

function readHeader(req: Req, name: string): string {
  const v = req.headers[name];
  return (Array.isArray(v) ? v[0] : v) || '';
}

function secretMatches(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req: Req, res: Res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const cronHeader = readHeader(req, 'x-cleanup-secret');
  const isCron = cronHeader.length > 0;
  if (isCron) {
    const expected = process.env.CLEANUP_CRON_SECRET || '';
    if (!secretMatches(cronHeader, expected)) {
      return res.status(403).json({ error: 'Secret dọn dẹp không hợp lệ' });
    }
  } else if (!guard(req, res)) {
    return;
  }

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return res.status(503).json({ error: 'Thiếu SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY trên server' });
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const maxBatches = isCron ? MAX_CRON_BATCHES : MAX_BROWSER_BATCHES;
  let totalRemoved = 0;
  let totalFailed = 0;

  try {
    for (let i = 0; i < maxBatches; i++) {
      const { data, error: popErr } = await admin.rpc('pop_storage_cleanup_batch', { p_limit: BATCH_SIZE });
      if (popErr) throw popErr;

      const rows = (Array.isArray(data) ? data : []) as QueueRow[];
      if (rows.length === 0) break;

      const byBucket = new Map<string, QueueRow[]>();
      for (const r of rows) {
        const list = byBucket.get(r.bucket_id) || [];
        list.push(r);
        byBucket.set(r.bucket_id, list);
      }

      const doneIds: number[] = [];
      const failed: Array<{ id: number; error: string }> = [];

      for (const [bucket, items] of byBucket.entries()) {
        const paths = items.map(item => item.object_path);
        const { error: rmErr } = await admin.storage.from(bucket).remove(paths);
        if (rmErr) {
          const msg = rmErr.message || 'Storage remove failed';
          for (const item of items) failed.push({ id: item.id, error: msg });
        } else {
          for (const item of items) doneIds.push(item.id);
        }
      }

      const { error: ackErr } = await admin.rpc('ack_storage_cleanup', {
        p_done_ids: doneIds,
        p_failed: failed,
      });
      if (ackErr) throw ackErr;

      totalRemoved += doneIds.length;
      totalFailed += failed.length;

      // Dừng nếu không có mục nào thành công (tránh lặp vô hạn khi Storage lỗi) hoặc đã hết hàng đợi
      if (doneIds.length === 0 || rows.length < BATCH_SIZE) break;
    }

    return res.status(200).json({ removed: totalRemoved, failed: totalFailed });
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || 'Lỗi máy chủ khi dọn Storage' });
  }
}
