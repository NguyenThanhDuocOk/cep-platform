import { terms, type University } from '@/features/universities/catalog';

type Sample = Pick<University, 'slug' | 'name' | 'city' | 'province' | 'cover' | 'major' | 'website' | 'description'>
  & Partial<Pick<University, 'degree' | 'instruction' | 'scholarshipType' | 'classification' | 'wideCover'>>;

const examples: Sample[] = [
  {
    slug: 'tsinghua-university', name: terms('Đại học Thanh Hoa', 'Tsinghua University', '清华大学'),
    city: 'beijing', province: 'beijing', cover: 1, wideCover: '/images/campus-1-wide.webp', major: ['engineering', 'science', 'economics'],
    website: 'https://www.tsinghua.edu.cn/en/',
    description: 'Khám phá các hướng học tập về kỹ thuật, khoa học và quản trị tại Bắc Kinh. Thanh Hoa là điểm bắt đầu để tìm hiểu môi trường nghiên cứu và các lựa chọn đào tạo liên ngành.',
  },
  {
    slug: 'peking-university', name: terms('Đại học Bắc Kinh', 'Peking University', '北京大学'),
    city: 'beijing', province: 'beijing', cover: 2, major: ['languages', 'science', 'economics'],
    website: 'https://english.pku.edu.cn/',
    description: 'Tìm hiểu môi trường đại học tại Bắc Kinh với các hướng đào tạo từ khoa học tự nhiên đến ngôn ngữ, nhân văn và kinh tế.',
    degree: ['language', 'bachelor', 'master', 'doctorate'],
  },
  {
    slug: 'fudan-university', name: terms('Đại học Phúc Đán', 'Fudan University', '复旦大学'),
    city: 'shanghai', province: 'shanghai', cover: 3, major: ['economics', 'languages', 'medicine'],
    website: 'https://www.fudan.edu.cn/en/',
    description: 'Một lựa chọn để tìm hiểu các hướng học về kinh tế, nhân văn và y khoa tại Thượng Hải, nơi có nhiều cơ hội tiếp xúc với môi trường quốc tế.',
    scholarshipType: ['csc', 'provincial'],
  },
  {
    slug: 'zhejiang-university', name: terms('Đại học Chiết Giang', 'Zhejiang University', '浙江大学'),
    city: 'hangzhou', province: 'zhejiang', cover: 4, major: ['engineering', 'science', 'medicine'],
    website: 'https://www.zju.edu.cn/english/',
    description: 'Khám phá các hướng đào tạo về công nghệ, khoa học và y khoa tại Hàng Châu, một điểm đến du học ở vùng Giang Nam.',
  },
  {
    slug: 'wuhan-university', name: terms('Đại học Vũ Hán', 'Wuhan University', '武汉大学'),
    city: 'wuhan', province: 'hubei', cover: 5, major: ['science', 'engineering', 'languages'],
    website: 'https://en.whu.edu.cn/',
    description: 'Tìm hiểu một môi trường đào tạo đa ngành ở Vũ Hán, với các hướng tham khảo từ khoa học tự nhiên đến kỹ thuật và nhân văn.',
    degree: ['language', 'bachelor', 'master', 'doctorate'],
  },
  {
    slug: 'nanjing-university', name: terms('Đại học Nam Kinh', 'Nanjing University', '南京大学'),
    city: 'nanjing', province: 'jiangsu', cover: 6, major: ['science', 'languages', 'education'],
    website: 'https://www.nju.edu.cn/en/',
    description: 'Tìm hiểu các hướng nghiên cứu khoa học và nhân văn tại Nam Kinh, thành phố có lịch sử lâu đời và nhiều cơ sở giáo dục đại học.',
    instruction: ['chinese'],
  },
  {
    slug: 'shanghai-jiao-tong-university', name: terms('Đại học Giao thông Thượng Hải', 'Shanghai Jiao Tong University', '上海交通大学'),
    city: 'shanghai', province: 'shanghai', cover: 4, major: ['engineering', 'medicine', 'economics'],
    website: 'https://en.sjtu.edu.cn/',
    description: 'Tham khảo các hướng học kỹ thuật, y khoa và quản trị trong môi trường đại học tại Thượng Hải.',
  },
  {
    slug: 'beijing-normal-university', name: terms('Đại học Sư phạm Bắc Kinh', 'Beijing Normal University', '北京师范大学'),
    city: 'beijing', province: 'beijing', cover: 6, major: ['education', 'languages', 'science'],
    website: 'https://english.bnu.edu.cn/',
    description: 'Tìm hiểu các hướng học liên quan đến giáo dục, ngôn ngữ và khoa học tại thủ đô Bắc Kinh.',
    instruction: ['chinese'],
  },
  {
    slug: 'xiamen-university', name: terms('Đại học Hạ Môn', 'Xiamen University', '厦门大学'),
    city: 'xiamen', province: 'fujian', cover: 6, major: ['economics', 'science', 'languages'],
    website: 'https://en.xmu.edu.cn/',
    description: 'Khám phá các lựa chọn về kinh tế, khoa học và nhân văn tại Hạ Môn, thành phố ven biển thuộc tỉnh Phúc Kiến.',
    degree: ['language', 'bachelor', 'master', 'doctorate'], scholarshipType: ['csc', 'provincial', 'university'],
  },
  {
    slug: 'sichuan-university', name: terms('Đại học Tứ Xuyên', 'Sichuan University', '四川大学'),
    city: 'chengdu', province: 'sichuan', cover: 5, major: ['medicine', 'engineering', 'languages'],
    website: 'https://en.scu.edu.cn/',
    description: 'Tham khảo các hướng học về y khoa, kỹ thuật và nhân văn trong môi trường đa ngành tại Thành Đô.',
  },
  {
    slug: 'sun-yat-sen-university', name: terms('Đại học Trung Sơn', 'Sun Yat-sen University', '中山大学'),
    city: 'guangzhou', province: 'guangdong', cover: 3, major: ['medicine', 'science', 'economics'],
    website: 'https://www.sysu.edu.cn/sysuen/',
    description: 'Khám phá các hướng đào tạo về sức khỏe, khoa học và kinh tế tại Quảng Châu.',
    scholarshipType: ['csc', 'provincial', 'university'],
  },
  {
    slug: 'harbin-institute-of-technology', name: terms('Đại học Công nghiệp Cáp Nhĩ Tân', 'Harbin Institute of Technology', '哈尔滨工业大学'),
    city: 'harbin', province: 'heilongjiang', cover: 2, major: ['engineering', 'science'],
    website: 'https://en.hit.edu.cn/',
    description: 'Tìm hiểu các hướng kỹ thuật và khoa học tại Cáp Nhĩ Tân, một điểm đến đại học ở Đông Bắc Trung Quốc.',
  },
  {
    slug: 'beijing-foreign-studies-university', name: terms('Đại học Ngoại ngữ Bắc Kinh', 'Beijing Foreign Studies University', '北京外国语大学'),
    city: 'beijing', province: 'beijing', cover: 1, major: ['languages', 'education', 'economics'],
    website: 'https://en.bfsu.edu.cn/',
    description: 'Tham khảo môi trường học ngoại ngữ và giao tiếp liên văn hóa tại Bắc Kinh.',
    classification: ['211', 'double'], degree: ['language', 'bachelor', 'master'],
  },
  {
    slug: 'chengdu-neusoft-university', name: terms('Đại học Neusoft Thành Đô', 'Chengdu Neusoft University', '成都东软学院'),
    city: 'chengdu', province: 'sichuan', cover: 4, major: ['engineering', 'economics'],
    description: 'Lựa chọn minh họa để thử bộ lọc trường tư thục và nhóm ngành công nghệ tại Thành Đô.',
    degree: ['bachelor'], instruction: ['chinese'], classification: [], scholarshipType: ['other'],
  },
];

export const universitySamples: University[] = examples.map((sample) => ({
  institutionType: sample.slug === 'chengdu-neusoft-university' ? 'private' : 'public',
  degree: ['bachelor', 'master', 'doctorate'],
  instruction: ['chinese', 'english'],
  scholarshipType: ['csc', 'university'],
  classification: ['985', '211', 'double'],
  source: { status: 'sample' },
  ...sample,
}));
