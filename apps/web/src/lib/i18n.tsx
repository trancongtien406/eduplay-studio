'use client';

import { type ReactNode, createContext, useContext, useEffect, useState } from 'react';

const vi = {
  brand: 'EduPlay Studio',
  tagline: 'Biến bài giảng thành tiết chơi có mục tiêu học tập.',
  login: 'Đăng nhập',
  signup: 'Tạo tài khoản giáo viên',
  logout: 'Thoát',
  library: 'Thư viện',
  catalog: 'Danh mục game',
  studio: 'Bảng làm việc',
  report: 'Báo cáo',
  join: 'Vào phòng',
  start: 'Bắt đầu',
  pause: 'Tạm dừng',
  resume: 'Tiếp tục',
  lock: 'Chốt câu',
  skip: 'Bỏ qua',
  next: 'Câu tiếp',
  end: 'Kết thúc',
  submit: 'Gửi đáp án',
  retry: 'Thử lại',
  attack: 'Tấn công',
  shield: 'Khiên',
  combo: 'Combo',
  support: 'Hỗ trợ',
  pass: 'Bỏ lượt',
  arrow: 'Mũi tên',
  cannon: 'Đại bác',
  food: 'Lương thực',
  wood: 'Gỗ',
  stone: 'Đá',
  shot: 'Sút',
  claim: 'Luận điểm',
  evidence: 'Dẫn chứng',
  rebuttal: 'Phản biện',
  testify: 'Làm chứng',
  argue: 'Kết luận',
  play: 'Đánh thẻ',
  row: 'Chèo',
  steer: 'Lái',
  offer: 'Đề nghị',
  demand: 'Yêu cầu',
  compromise: 'Nhân nhượng',
  pathA: 'Nhánh A',
  pathB: 'Nhánh B',
  nitro: 'Dùng nitro',
  correct: 'Đúng',
  partial: 'Một phần',
  incorrect: 'Sai',
  waiting: 'Đang chờ cả lớp',
  explain: 'Lời giải',
  teacherOnly: 'Chỉ giáo viên thấy đáp án',
  learning: 'Bằng chứng học tập',
  gameResults: 'Kết quả trò chơi',
  hostOnly: 'Máy chiếu',
  individual: 'Mỗi học sinh một máy',
  team: 'Mỗi nhóm một máy',
  hybrid: 'Tại lớp và trực tuyến',
  language: 'English',
};

const en: typeof vi = {
  brand: 'EduPlay Studio',
  tagline: 'Turn a lesson into a class game with learning goals.',
  login: 'Log in',
  signup: 'Create a teacher account',
  logout: 'Log out',
  library: 'Library',
  catalog: 'Game catalog',
  studio: 'Studio',
  report: 'Report',
  join: 'Join room',
  start: 'Start',
  pause: 'Pause',
  resume: 'Resume',
  lock: 'Lock answers',
  skip: 'Skip',
  next: 'Next',
  end: 'End',
  submit: 'Submit',
  retry: 'Try again',
  attack: 'Attack',
  shield: 'Shield',
  combo: 'Combo',
  support: 'Support',
  pass: 'Pass',
  arrow: 'Arrow',
  cannon: 'Cannon',
  food: 'Food',
  wood: 'Wood',
  stone: 'Stone',
  shot: 'Shot',
  claim: 'Claim',
  evidence: 'Evidence',
  rebuttal: 'Rebuttal',
  testify: 'Testify',
  argue: 'Close',
  play: 'Play card',
  row: 'Row',
  steer: 'Steer',
  offer: 'Offer',
  demand: 'Demand',
  compromise: 'Compromise',
  pathA: 'Branch A',
  pathB: 'Branch B',
  nitro: 'Use nitro',
  correct: 'Correct',
  partial: 'Partial',
  incorrect: 'Incorrect',
  waiting: 'Waiting for the class',
  explain: 'Explanation',
  teacherOnly: 'Answer key is teacher-only',
  learning: 'Learning evidence',
  gameResults: 'Game results',
  hostOnly: 'Projector',
  individual: 'One device each',
  team: 'One device per team',
  hybrid: 'In class and online',
  language: 'Tiếng Việt',
};

type Messages = typeof vi;
type Locale = 'vi' | 'en';

const Ctx = createContext<{
  m: Messages;
  locale: Locale;
  toggle: () => void;
  assets: Record<string, string>;
}>({
  m: vi,
  locale: 'vi',
  toggle: () => undefined,
  assets: {},
});

export function Providers({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>('vi');
  const [assets, setAssets] = useState<Record<string, string>>({});
  useEffect(() => {
    const saved = localStorage.getItem('eduplay-locale');
    if (saved === 'en' || saved === 'vi') setLocale(saved);
    void fetch('/assets/index.json')
      .then((res) => (res.ok ? res.json() : {}))
      .then((data) => setAssets(data as Record<string, string>))
      .catch(() => undefined);
  }, []);
  return (
    <Ctx.Provider
      value={{
        m: locale === 'en' ? en : vi,
        locale,
        assets,
        toggle: () => {
          const next = locale === 'vi' ? 'en' : 'vi';
          localStorage.setItem('eduplay-locale', next);
          setLocale(next);
        },
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useI18n() {
  return useContext(Ctx);
}
