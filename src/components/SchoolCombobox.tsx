import React, { useEffect, useMemo, useState } from 'react';
import { MapPin, School } from 'lucide-react';
import { SchoolItem } from '../types/exam';
import {
  canonicalSchoolName,
  fetchSchools,
  findProvinceForSchool,
  getProvinces,
  getSchoolsByProvince,
  normalizeSchoolKey,
} from '../lib/schools';
import { ThemedSelect, ThemedSelectOption } from './ui/ThemedSelect';

export interface SchoolComboboxProps {
  value: string;
  schoolId?: string | null;
  province?: string;
  onProvinceChange?: (province: string) => void;
  onChange: (name: string, schoolId: string | null, province?: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  allowAllOption?: boolean;
  allLabel?: string;
  pill?: boolean;
  size?: 'sm' | 'md';
  layout?: 'row' | 'stack';
  className?: string;
  ariaLabel?: string;
}

/**
 * Bộ chọn 2 bước bắt buộc: Tỉnh/Thành phố (34 tỉnh/thành mới + Khối ĐH/Khác) -> Trường học chuẩn.
 * Không cho phép tự gõ tạo tên trường tự do.
 */
export const ProvinceSchoolPicker: React.FC<SchoolComboboxProps> = ({
  value,
  schoolId = null,
  province: controlledProvince,
  onProvinceChange,
  onChange,
  placeholder = 'Chọn trường học…',
  disabled = false,
  allowAllOption = false,
  allLabel = 'Mọi trường trong tỉnh',
  pill = false,
  size = 'md',
  layout = 'row',
  className = '',
  ariaLabel = 'Trường học',
}) => {
  const provinces = useMemo(() => getProvinces(), []);
  const canonicalValue = canonicalSchoolName(value);

  const [internalProvince, setInternalProvince] = useState(controlledProvince || '');
  const activeProvince = controlledProvince !== undefined ? controlledProvince : internalProvince;

  const [schoolNames, setSchoolNames] = useState<string[]>([]);
  const [dbItems, setDbItems] = useState<SchoolItem[]>([]);

  // Tự động suy luận Tỉnh/Thành từ tên trường hiện có nếu caller chưa truyền province
  useEffect(() => {
    if (controlledProvince !== undefined) return;
    if (!canonicalValue) return;
    let alive = true;
    findProvinceForSchool(canonicalValue).then((found) => {
      if (alive && found) {
        setInternalProvince((prev) => prev || found);
      }
    });
    return () => {
      alive = false;
    };
  }, [canonicalValue, controlledProvince]);

  // Nạp danh sách trường thuộc tỉnh đã chọn (ưu tiên catalog tức thì + đồng bộ ID từ DB)
  useEffect(() => {
    let alive = true;
    if (!activeProvince) {
      setSchoolNames([]);
      setDbItems([]);
      return;
    }

    getSchoolsByProvince(activeProvince).then((names) => {
      if (alive) setSchoolNames(names);
    });
    fetchSchools('', activeProvince).then((rows) => {
      if (alive) setDbItems(rows);
    });

    return () => {
      alive = false;
    };
  }, [activeProvince]);

  const dbIdMap = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    for (const row of dbItems) {
      if (!row.id || row.id.startsWith('local-') || row.id.startsWith('cat-')) continue;
      map.set(normalizeSchoolKey(row.name), { id: row.id, name: row.name });
    }
    return map;
  }, [dbItems]);

  const provinceOptions: ThemedSelectOption[] = useMemo(() => {
    const base = provinces.map((p) => ({ value: p, label: p }));
    return allowAllOption ? [{ value: '', label: 'Mọi tỉnh/thành' }, ...base] : base;
  }, [provinces, allowAllOption]);

  const schoolOptions: ThemedSelectOption[] = useMemo(() => {
    if (!activeProvince) return [];
    const seen = new Set<string>();
    const list: ThemedSelectOption[] = [];
    if (allowAllOption) {
      list.push({ value: '', label: allLabel });
    }
    for (const name of schoolNames) {
      const k = normalizeSchoolKey(name);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      list.push({ value: name, label: name });
    }
    // Bổ sung các trường DB verified thuộc tỉnh nếu catalog chưa có
    for (const row of dbItems) {
      const k = normalizeSchoolKey(row.name);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      list.push({ value: row.name, label: row.name });
    }
    return list;
  }, [activeProvince, allowAllOption, allLabel, schoolNames, dbItems]);

  const matchedSchoolValue = useMemo(() => {
    if (!canonicalValue || !activeProvince) return '';
    const key = normalizeSchoolKey(canonicalValue);
    const hit = schoolOptions.find((o) => o.value && normalizeSchoolKey(o.value) === key);
    return hit ? hit.value : '';
  }, [canonicalValue, activeProvince, schoolOptions]);

  const handleProvinceSelect = (nextProv: string) => {
    if (controlledProvince === undefined) {
      setInternalProvince(nextProv);
    }
    onProvinceChange?.(nextProv);
    onChange('', null, nextProv);
  };

  const handleSchoolSelect = (nextName: string) => {
    if (!nextName) {
      onChange('', null, activeProvince);
      return;
    }
    const dbHit = dbIdMap.get(normalizeSchoolKey(nextName));
    onChange(dbHit?.name || nextName, dbHit?.id || (schoolId && !schoolId.startsWith('local-') && !schoolId.startsWith('cat-') ? schoolId : null), activeProvince);
  };

  return (
    <div
      className={
        layout === 'stack'
          ? `grid grid-cols-1 gap-2 ${className}`
          : `grid grid-cols-1 sm:grid-cols-2 gap-2 ${className}`
      }
    >
      <ThemedSelect
        pill={pill}
        size={size}
        searchable
        disabled={disabled}
        value={activeProvince}
        onChange={handleProvinceSelect}
        options={provinceOptions}
        placeholder={allowAllOption ? 'Mọi tỉnh/thành' : 'Chọn tỉnh / thành phố…'}
        searchPlaceholder="Tìm tỉnh/thành…"
        emptyText="Không tìm thấy tỉnh/thành"
        leftIcon={<MapPin className="w-3.5 h-3.5" />}
        ariaLabel="Tỉnh / Thành phố"
      />

      <ThemedSelect
        pill={pill}
        size={size}
        searchable
        disabled={disabled || !activeProvince}
        value={matchedSchoolValue}
        onChange={handleSchoolSelect}
        options={schoolOptions}
        placeholder={!activeProvince ? (allowAllOption ? 'Chọn tỉnh để lọc trường' : 'Chọn tỉnh/thành trước') : placeholder}
        searchPlaceholder="Tìm tên trường THPT…"
        emptyText="Không thấy trường phù hợp trong tỉnh"
        leftIcon={<School className="w-3.5 h-3.5" />}
        ariaLabel={ariaLabel}
      />
    </div>
  );
};

export const SchoolCombobox = ProvinceSchoolPicker;
