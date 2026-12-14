export const POLICY_VERSION = '2026.12.14-v1';
export const POLICY_EFFECTIVE_DATE = '14/12/2026';

export interface OperatorInfo {
  platformName: string;
  domain: string;
  entityName: string;
  taxOrRegistrationId: string;
  address: string;
  dpoContactName: string;
  privacyEmail: string;
  supportPhone: string;
}

/**
 * Thông tin Đơn vị vận hành / Bên kiểm soát dữ liệu cá nhân (Data Controller).
 * Cập nhật các trường [Điền thông tin ...] tại đây trước khi phát hành chính thức.
 */
export const OPERATOR_INFO: OperatorInfo = {
  platformName: 'YuhQuiz',
  domain: 'https://yuhquiz.id.vn',
  entityName: 'Huy Nguyen Van',
  taxOrRegistrationId: '', //[Điền thông tin Mã số thuế / Giấy phép hoạt động hoặc để trống nếu cá nhân]
  address: 'Hòa Lạc, Hà Nội, Việt Nam',
  dpoContactName: 'Huy Nguyen Van', //[Điền thông tin Người phụ trách bảo vệ dữ liệu (DPO) hoặc để trống nếu cá nhân]
  privacyEmail: 'huynv310.work.dev@gmail.com', //[Điền thông tin Email liên hệ bảo vệ dữ liệu]
  supportPhone: '', //[Điền thông tin Số điện thoại hỗ trợ hoặc để trống nếu không có]
};

export interface PolicySection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface CookieClassificationRow {
  category: string;
  keysOrCookies: string;
  purpose: string;
  duration: string;
  requirement: 'Bắt buộc' | 'Tùy chọn';
}

export interface NonConsentMatrixRow {
  scenario: string;
  technicalBehavior: string;
  featureScope: string;
  feedbackAndReconsent: string;
}

export const TERMS_SECTIONS: PolicySection[] = [
  {
    id: 'terms-scope',
    heading: '1. Phạm vi áp dụng & Chấp nhận điều khoản',
    paragraphs: [
      `Điều khoản Sử dụng này điều chỉnh việc truy cập và sử dụng nền tảng ${OPERATOR_INFO.platformName} tại địa chỉ ${OPERATOR_INFO.domain} do ${OPERATOR_INFO.entityName} vận hành.`,
      'Bằng việc tạo tài khoản, đăng nhập hoặc bấm chấp thuận trên Cổng xác nhận, người dùng (Giáo viên, Học sinh và Người giám hộ hợp pháp nếu học sinh dưới 16 tuổi) xác nhận đã đọc, hiểu và đồng ý tuân thủ các quy định dưới đây.',
    ],
  },
  {
    id: 'terms-rights-obligations',
    heading: '2. Quyền và nghĩa vụ của người dùng',
    paragraphs: [
      'Người dùng chịu trách nhiệm bảo mật thông tin đăng nhập, tính chính xác của hồ sơ cá nhân (họ tên, trường học, khối lớp, số điện thoại liên hệ) và mọi hoạt động phát sinh từ tài khoản của mình.',
    ],
    bullets: [
      'Đối với Học sinh: Tự giác làm bài trung thực, không sử dụng công cụ gian lận, không can thiệp trái phép vào hệ thống chấm điểm, mã đề hoặc tệp cứu hộ (.yuhquiz).',
      'Đối với Giáo viên: Chịu trách nhiệm về bản quyền, tính hợp pháp và nội dung đề thi, hình ảnh, lời giải tải lên hệ thống; chỉ sử dụng kết quả thi và nhật ký giám sát của học sinh đúng mục đích giáo dục.',
      'Nghiêm cấm: Tấn công từ chối dịch vụ, dò quét lỗ hổng, thu thập dữ liệu trái phép (scraping), giả mạo danh tính hoặc phát tán nội dung vi phạm pháp luật.',
    ],
  },
  {
    id: 'terms-availability-liability',
    heading: '3. Tính sẵn sàng và giới hạn trách nhiệm',
    paragraphs: [
      'Nền tảng cung cấp cơ chế lưu nháp cục bộ và xuất tệp cứu hộ mã hóa (.yuhquiz) nhằm giảm thiểu rủi ro mất bài khi gián đoạn mạng. Tuy nhiên, hệ thống được cung cấp theo nguyên trạng ("as-is"); đơn vị vận hành không chịu trách nhiệm đối với các thiệt hại gián tiếp phát sinh từ sự cố đường truyền phía thiết bị người dùng, trình duyệt không tương thích hoặc việc người dùng từ chối bật bộ nhớ bắt buộc phục vụ lưu bài.',
      'Đơn vị vận hành có quyền tạm khóa hoặc chấm dứt tài khoản vi phạm nghiêm trọng quy chế thi hoặc có hành vi xâm hại an toàn hệ thống.',
    ],
  },
];

export const PRIVACY_SECTIONS: PolicySection[] = [
  {
    id: 'privacy-legal-basis',
    heading: '1. Cơ sở pháp lý & Cam kết tuân thủ',
    paragraphs: [
      'Chính sách này được xây dựng theo Nghị định số 13/2023/NĐ-CP của Chính phủ Việt Nam về Bảo vệ dữ liệu cá nhân và các nguyên tắc minh bạch của Quy định chung về Bảo vệ dữ liệu (GDPR).',
      `Chủ thể kiểm soát và xử lý dữ liệu: ${OPERATOR_INFO.entityName} (Liên hệ bảo vệ dữ liệu: ${OPERATOR_INFO.dpoContactName} — Email: ${OPERATOR_INFO.privacyEmail}).`,
    ],
  },
  {
    id: 'privacy-data-collected',
    heading: '2. Phạm vi dữ liệu cá nhân được thu thập',
    paragraphs: [
      'YuhQuiz chỉ thu thập dữ liệu tối thiểu cần thiết để cung cấp dịch vụ khảo thí và luyện tập:',
    ],
    bullets: [
      'Dữ liệu định danh & hồ sơ (bảng profiles): Họ và tên, địa chỉ Email, số điện thoại, ngày sinh, tên trường học, khối lớp, vai trò (Giáo viên/Học sinh), mã định danh người dùng (user_code) và ảnh đại diện (nếu đăng nhập qua Google OAuth).',
      'Dữ liệu học tập & bài thi (bảng submissions, student_mistakes, class_memberships): Bài làm, điểm số, lịch sử luyện tập, danh sách câu sai và lớp học tham gia.',
      'Dữ liệu bảo đảm trung thực phòng thi (chỉ ghi nhận trong lúc đang làm bài): Số lần chuyển tab/rời cửa sổ và nhật ký sự kiện giám sát hậu kiểm (telemetry_logs) gửi kèm bài nộp để giáo viên đối soát.',
      'Dữ liệu kỹ thuật & an toàn: Địa chỉ IP được băm một chiều (SHA-256) phía máy chủ BFF (/api/auth/*) để giới hạn tần suất đăng nhập sai; nhật ký lỗi trình duyệt (client_errors) chỉ gửi khi người dùng bật nhóm Chức năng & Phân tích lỗi.',
    ],
  },
  {
    id: 'privacy-purposes-third-parties',
    heading: '3. Mục đích xử lý & Bên thứ ba cung cấp hạ tầng',
    paragraphs: [
      'Dữ liệu cá nhân không bao giờ được bán, cho thuê hoặc chia sẻ cho mục đích quảng cáo tiếp thị. Dữ liệu chỉ được xử lý thông qua các nhà cung cấp hạ tầng kỹ thuật sau:',
    ],
    bullets: [
      'Supabase: Cơ sở dữ liệu, xác thực tài khoản và lưu trữ tệp đề thi/ảnh câu hỏi.',
      'Vercel: Hạ tầng lưu trữ ứng dụng web và API BFF xử lý phiên đăng nhập an toàn (HttpOnly Cookie).',
      'Cloudflare Workers: Bộ nhớ đệm (edge cache) phục vụ tải tệp PDF đề thi công khai nhanh hơn.',
      'Google (Tùy chọn): Dịch vụ Google OAuth (chỉ khi người dùng tự chọn "Đăng nhập nhanh với Google") và phông chữ Google Fonts.',
    ],
  },
  {
    id: 'privacy-retention',
    heading: '4. Thời gian lưu trữ dữ liệu',
    paragraphs: [
      'Dữ liệu tài khoản, lớp học và lịch sử bài thi được lưu trữ trong suốt thời gian tài khoản còn hoạt động để phục vụ việc tra cứu điểm số và ôn tập của học sinh/giáo viên.',
      'Cookie phiên đăng nhập có thời hạn tối đa 72 giờ (giới hạn tuyệt đối) và cookie làm mới tối đa 30 ngày hoặc bị xóa ngay khi người dùng đăng xuất. Khi người dùng thực hiện "Xóa tài khoản" trong mục Hồ sơ cá nhân, dữ liệu hồ sơ, bài nộp, kho câu hỏi và tệp đính kèm liên quan sẽ bị xóa vĩnh viễn khỏi hệ thống.',
    ],
  },
  {
    id: 'privacy-children',
    heading: '5. Bảo vệ dữ liệu của học sinh dưới 16 tuổi',
    paragraphs: [
      'Theo Điều 20 Nghị định 13/2023/NĐ-CP, việc xử lý dữ liệu cá nhân của trẻ em (người dưới 16 tuổi) phải có sự đồng ý của trẻ em (nếu đủ từ 7 tuổi trở lên) VÀ sự đồng ý của cha, mẹ hoặc người giám hộ hợp pháp.',
      'Khi đăng ký tài khoản hoặc hoàn tất hồ sơ cho học sinh dưới 16 tuổi, người sử dụng phải xác nhận đã thông báo và có sự chấp thuận của phụ huynh/người giám hộ. Phụ huynh/người giám hộ có thể yêu cầu xem, chỉnh sửa hoặc xóa dữ liệu của học sinh bất cứ lúc nào thông qua tài khoản hoặc qua email liên hệ DPO.',
    ],
  },
  {
    id: 'privacy-subject-rights',
    heading: '6. Quyền của chủ thể dữ liệu & Cách thực hiện',
    paragraphs: [
      'Bạn có đầy đủ các quyền theo Nghị định 13/2023/NĐ-CP và GDPR:',
    ],
    bullets: [
      'Quyền được biết & Quyền truy cập: Xem trực tiếp toàn bộ thông tin hồ sơ, lớp học và lịch sử điểm số trong tài khoản.',
      'Quyền chỉnh sửa: Cập nhật họ tên, số điện thoại, trường học, ngày sinh, khối lớp tại mục Hồ sơ cá nhân.',
      'Quyền xóa dữ liệu: Tự xóa vĩnh viễn tài khoản và dữ liệu liên quan trực tiếp bằng tính năng "Xóa tài khoản" trong Hồ sơ cá nhân.',
      'Quyền rút lại sự đồng ý & Phản đối xử lý: Bấm "Cài đặt Cookie & Quyền riêng tư" ở chân trang hoặc trong menu ứng dụng bất cứ lúc nào để tắt nhóm Tùy chọn hoặc rút lại sự đồng ý xử lý dữ liệu cốt lõi (chuyển về chế độ Guest / Read-only).',
      `Mọi yêu cầu khiếu nại hoặc hỗ trợ khác xin gửi về: ${OPERATOR_INFO.privacyEmail}.`,
    ],
  },
];

export const COOKIE_SECTIONS: PolicySection[] = [
  {
    id: 'cookie-overview',
    heading: '1. Cookie và công nghệ lưu trữ cục bộ là gì?',
    paragraphs: [
      'Ngoài Cookie HTTP tiêu chuẩn do máy chủ BFF đặt để bảo vệ phiên đăng nhập khỏi tấn công XSS/CSRF, YuhQuiz còn sử dụng bộ nhớ trình duyệt (localStorage, sessionStorage và IndexedDB) để giữ nháp bài làm khi mất mạng và ghi nhớ tùy chọn giao diện.',
      'YuhQuiz không sử dụng cookie quảng cáo hay công cụ theo dõi hành vi bên thứ ba (như Google Analytics hay Facebook Pixel) tại phiên bản hiện tại.',
    ],
  },
  {
    id: 'cookie-control',
    heading: '2. Cách kiểm soát và thay đổi lựa chọn',
    paragraphs: [
      'Bạn có thể chấp nhận tất cả, chỉ dùng nhóm bắt buộc kỹ thuật, tùy chỉnh chi tiết từng nhóm, hoặc chuyển sang chế độ chỉ xem (Guest / Read-only) thông qua liên kết "Cài đặt Cookie & Quyền riêng tư" đặt cố định ở chân trang web và trong thanh điều hướng khi đã đăng nhập.',
    ],
  },
];

export const COOKIE_CLASSIFICATION_TABLE: CookieClassificationRow[] = [
  {
    category: 'Cookie phiên xác thực (BFF)',
    keysOrCookies: 'yq_rt, yq_iat (HttpOnly, SameSite=Strict, Secure)',
    purpose: 'Duy trì phiên đăng nhập an toàn (chống đọc token bằng JavaScript), giới hạn thời lượng phiên tối đa 72 giờ và chống CSRF.',
    duration: 'yq_iat: 72 giờ; yq_rt: tối đa 30 ngày (xóa ngay khi đăng xuất)',
    requirement: 'Bắt buộc',
  },
  {
    category: 'Lưu trữ phiên & Điều hướng thi',
    keysOrCookies: 'sb-* (chế độ local), *-code-verifier (PKCE), yq_pending_exam (sessionStorage)',
    purpose: 'Hoàn tất luồng đăng nhập OAuth PKCE an toàn và đưa thí sinh vào đúng mã đề sau khi đăng nhập.',
    duration: 'Theo phiên tab trình duyệt (xóa khi đóng tab hoặc hoàn tất chuyển hướng)',
    requirement: 'Bắt buộc',
  },
  {
    category: 'Lưu nháp bài làm & Cứu hộ thi',
    keysOrCookies: 'session_*, start_time_*, draft_*, exam_expire_v2_*, yq_rescue_* (localStorage)',
    purpose: 'Lưu đáp án đang làm theo thời gian thực để không mất bài khi rớt mạng hoặc tải lại trang, hỗ trợ xuất tệp cứu hộ .yuhquiz.',
    duration: 'Đến khi nộp bài thành công hoặc người dùng xóa dữ liệu cục bộ',
    requirement: 'Bắt buộc',
  },
  {
    category: 'Telemetry giám sát phòng thi',
    keysOrCookies: 'IndexedDB: yuhquiz / telemetry',
    purpose: 'Ghi nhận sự kiện rời màn hình/chuyển tab trong lúc làm bài thi và gửi 1 lần cùng bài nộp để bảo đảm công bằng thi cử.',
    duration: 'Chỉ trong phiên làm bài; xóa sau khi nộp bài xong',
    requirement: 'Bắt buộc',
  },
  {
    category: 'Ghi nhớ trạng thái đồng thuận',
    keysOrCookies: 'yq_consent (localStorage; RAM nếu bộ nhớ bị chặn)',
    purpose: 'Lưu lựa chọn quyền riêng tư và phiên bản chính sách đã xác nhận để không hỏi lại sai ý người dùng.',
    duration: 'Cho đến khi chính sách cập nhật phiên bản mới hoặc người dùng đặt lại',
    requirement: 'Bắt buộc',
  },
  {
    category: 'Tiện ích giao diện & Báo lỗi kỹ thuật',
    keysOrCookies: 'web_font_zoom, yq_pdf_viewer (localStorage), RPC log_client_error',
    purpose: 'Ghi nhớ cỡ chữ, chế độ hiển thị PDF ưa thích và gửi báo cáo lỗi runtime ẩn danh giúp đội kỹ thuật khắc phục sự cố.',
    duration: 'web_font_zoom / yq_pdf_viewer: lưu đến khi xóa hoặc tắt; log_client_error: theo phiên lỗi',
    requirement: 'Tùy chọn',
  },
  {
    category: 'Phân tích lưu lượng (Dự phòng tương lai)',
    keysOrCookies: 'Chưa kích hoạt (Cổng chặn sẵn cho script Analytics)',
    purpose: 'Đo lường lưu lượng truy cập ẩn danh nếu được triển khai trong tương lai; mặc định bị chặn hoàn toàn khi chưa đồng ý.',
    duration: 'Không áp dụng (chưa thu thập)',
    requirement: 'Tùy chọn',
  },
];

export const NON_CONSENT_MATRIX: NonConsentMatrixRow[] = [
  {
    scenario: '1. Bỏ qua, không bấm nút nào trên Banner (trạng thái unset)',
    technicalBehavior:
      'Không tự động gửi log lỗi (reportError bị chặn); không lưu web_font_zoom/yq_pdf_viewer xuống localStorage; không nạp script Analytics tương lai; chưa tự kích hoạt tính năng tùy chọn.',
    featureScope:
      'Xem Landing Page và toàn bộ 3 trang Chính sách bình thường. Nếu người dùng bấm Đăng nhập / Đăng ký / mở link phòng thi, hệ thống mở hộp thoại yêu cầu xác nhận điều khoản & cookie bắt buộc trước khi xác thực.',
    feedbackAndReconsent:
      'Giữ Banner ở cuối màn hình (không che nội dung) với 3 nút ngang hàng; người dùng có thể bấm bất cứ lúc nào hoặc mở từ Footer.',
  },
  {
    scenario: '2. Bấm "Chỉ dùng cookie bắt buộc / Từ chối" (từ chối nhóm Tùy chọn)',
    technicalBehavior:
      'Lưu yq_consent với essential=true, optional=false. Xóa sạch web_font_zoom và yq_pdf_viewer đang có; chặn reportError (log_client_error) và chặn mọi script Analytics tương lai; giữ nguyên cookie BFF (yq_rt, yq_iat) và lưu nháp bài thi khi người dùng đăng nhập/làm bài.',
    featureScope:
      'Truy cập và sử dụng đầy đủ 100% tính năng học tập, đăng nhập, tạo đề, làm bài thi, lưu nháp/cứu hộ. Các tùy chỉnh cỡ chữ/PDF chỉ giữ tạm trong RAM của phiên hiện tại.',
    feedbackAndReconsent:
      'Đóng Banner ngay sau khi chọn; hiển thị liên kết cố định "Cài đặt Cookie & Quyền riêng tư" ở Footer và menu ứng dụng để bật lại tùy chọn bất cứ lúc nào.',
  },
  {
    scenario: '3. Từ chối Điều khoản cốt lõi & Dữ liệu định danh (Guest / Read-only)',
    technicalBehavior:
      'Lưu trạng thái declined_core (essential=false, optional=false). Xóa bỏ optional storage; nếu đang có phiên đăng nhập thì tự động gọi signOutEverywhere() để xóa cookie phiên BFF (yq_rt, yq_iat) và phiên Supabase; không khởi chạy bootSession() hay reportError.',
    featureScope:
      'Chế độ xem giới hạn (Guest / Read-only): Trang chủ giới thiệu và 3 trang Chính sách hiển thị bình thường không treo trang. Vô hiệu hóa Đăng ký, Đăng nhập, Hoàn tất hồ sơ OAuth, Cổng học sinh/giáo viên và Phòng thi.',
    feedbackAndReconsent:
      'Hiển thị thanh thông báo giải thích rõ lý do kỹ thuật (cần cookie phiên & điều khoản cốt lõi để định danh, lưu bài và bảo mật) kèm nút "Mở lại cài đặt chấp thuận" nổi bật và liên kết cố định tại Footer.',
  },
];
