import type { Locale } from '@/i18n/config';

export type Localized = Record<Locale, string>;
export const terms = (vi: string, en: string, zh: string): Localized => ({ vi, en, 'zh-cn': zh });
export function withLabelFallback(value: Localized): Localized {
  const fallback = value.vi || value.en || value['zh-cn'] || '';
  return terms(value.vi || fallback, value.en || fallback, value['zh-cn'] || fallback);
}

export const degrees = {
  language: terms('Hệ tiếng', 'Chinese language', '汉语进修'),
  bachelor: terms('Đại học', 'Bachelor’s', '本科'),
  master: terms('Thạc sĩ', 'Master’s', '硕士'),
  doctorate: terms('Tiến sĩ', 'Doctorate', '博士'),
};

export const cities = {
  beijing: terms('Bắc Kinh', 'Beijing', '北京'),
  shanghai: terms('Thượng Hải', 'Shanghai', '上海'),
  hangzhou: terms('Hàng Châu', 'Hangzhou', '杭州'),
  wuhan: terms('Vũ Hán', 'Wuhan', '武汉'),
  nanjing: terms('Nam Kinh', 'Nanjing', '南京'),
  xiamen: terms('Hạ Môn', 'Xiamen', '厦门'),
  chengdu: terms('Thành Đô', 'Chengdu', '成都'),
  guangzhou: terms('Quảng Châu', 'Guangzhou', '广州'),
  harbin: terms('Cáp Nhĩ Tân', 'Harbin', '哈尔滨'),
};

export const provinces = {
  beijing: cities.beijing,
  shanghai: cities.shanghai,
  zhejiang: terms('Chiết Giang', 'Zhejiang', '浙江'),
  hubei: terms('Hồ Bắc', 'Hubei', '湖北'),
  jiangsu: terms('Giang Tô', 'Jiangsu', '江苏'),
  fujian: terms('Phúc Kiến', 'Fujian', '福建'),
  sichuan: terms('Tứ Xuyên', 'Sichuan', '四川'),
  guangdong: terms('Quảng Đông', 'Guangdong', '广东'),
  heilongjiang: terms('Hắc Long Giang', 'Heilongjiang', '黑龙江'),
};

export const majors = {
  engineering: terms('Kỹ thuật & công nghệ', 'Engineering & technology', '工程与技术'),
  economics: terms('Kinh tế & quản trị', 'Economics & management', '经济与管理'),
  languages: terms('Ngôn ngữ & nhân văn', 'Languages & humanities', '语言与人文'),
  education: terms('Giáo dục', 'Education', '教育学'),
  medicine: terms('Y khoa & sức khỏe', 'Medicine & health', '医学与健康'),
  science: terms('Khoa học tự nhiên', 'Natural sciences', '自然科学'),
};

export const classifications = {
  '985': terms('Dự án 985', 'Project 985', '985 工程'),
  '211': terms('Dự án 211', 'Project 211', '211 工程'),
  double: terms('Song nhất lưu', 'Double First-Class', '双一流'),
};

export const institutionTypes = {
  public: terms('Công lập', 'Public', '公立'),
  private: terms('Tư thục', 'Private', '民办'),
};

export const languages = {
  chinese: terms('Tiếng Trung', 'Chinese', '中文'),
  english: terms('Tiếng Anh', 'English', '英语'),
};

export const scholarships = {
  csc: terms('Học bổng Chính phủ Trung Quốc', 'Chinese Government Scholarship', '中国政府奖学金'),
  provincial: terms('Học bổng cấp tỉnh', 'Provincial scholarships', '省级奖学金'),
  university: terms('Học bổng trường', 'University scholarships', '院校奖学金'),
  other: terms('Học bổng khác', 'Other scholarships', '其他奖学金'),
};

export const filterOptions = {
  degree: degrees, city: cities, province: provinces, institutionType: institutionTypes,
  classification: classifications, major: majors, instruction: languages, scholarshipType: scholarships,
};

export type Filter = keyof typeof filterOptions;

export type University = {
  slug: string;
  name: Localized;
  city: string;
  province: string;
  classification: (keyof typeof classifications)[];
  institutionType: keyof typeof institutionTypes;
  degree: (keyof typeof degrees)[];
  major: string[];
  instruction: (keyof typeof languages)[];
  scholarshipType: (keyof typeof scholarships)[];
  cover: number;
  wideCover?: string;
  website?: string;
  description: string;
  overview?: Localized;
  source: { status: 'sample' | 'published'; admissionYear?: number; verifiedAt?: string };
  coverUrl?: string;
  logoUrl?: string;
  illustrative?: boolean;
  foundedYear?: number;
  featuredRank?: number;
  tuition?: { amount:number;currency:string;period:string|null }[];
  programCount?:number;
  labels?: Partial<Record<Filter, Record<string, Localized>>>;
  details?: UniversityDetails;
};

type Identified = { id: string; source_id?: string | null };
type NamedDetail = Identified & { name: Localized; details: Localized | null };
export type UniversityDetails = {
  rankings?: (Identified & { publisher_name: string; ranking_year: number; rank_value: string; scope: Localized; verified_at: string })[];
  overview: Localized;
  studentLife: Localized;
  programs: (Identified & { major_id: string; name: Localized; degree_code: keyof typeof degrees; instruction_codes: (keyof typeof languages)[]; duration_months: number | null })[];
  cycles: (Identified & { program_id: string | null; admission_year: number; label: Localized; opens_on: string | null; closes_on: string | null })[];
  requirements: (Identified & { cycle_id: string; requirement: Localized })[];
  scholarships: (NamedDetail & { cycle_id: string | null; type_code: keyof typeof scholarships })[];
  costs: (Identified & { cycle_id: string | null; category: string; label: Localized; amount: number; currency: string; period: string | null })[];
  housing: NamedDetail[];
  documents: (NamedDetail & { cycle_id: string | null })[];
  media: (Identified & { kind: 'logo' | 'cover' | 'wide_cover' | 'gallery'; asset_url: string; is_illustrative: boolean; position: number; alt_text: Localized | null;
    attribution?: string | null; usage_rights?: string | null })[];
  sources: (Identified & { url: string; title: Localized | null; applicable_year: number | null; verified_at: string | null })[];
};

export function schoolLabel(school: University, key: Filter, code: string): Localized {
  const defaults = filterOptions[key] as Record<string, Localized>;
  return withLabelFallback(school.labels?.[key]?.[code] ?? defaults[code] ?? terms(code, code, code));
}

export function catalogOptions(schools: University[]): Record<Filter, Record<string, Localized>> {
  const options = { ...filterOptions } as Record<Filter, Record<string, Localized>>;
  for (const key of ['city', 'province', 'major'] as const) {
    options[key] = {};
    for (const school of schools) {
      const value = school[key];
      for (const code of Array.isArray(value) ? value : [value]) {
        if (code) options[key][code] = schoolLabel(school, key, code);
      }
    }
  }
  return options;
}
