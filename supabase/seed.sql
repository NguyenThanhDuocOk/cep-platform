-- Generated from the existing TypeScript catalog and mock fixture.
-- Regenerate with: node scripts/generate-university-seed.mjs
-- Development only. All rows are unverified drafts. Academic and fee tables stay empty.
begin;

insert into public.provinces (code, names)
select code, names from jsonb_to_recordset('[
  {
    "code": "beijing",
    "names": {
      "vi": "Bắc Kinh",
      "en": "Beijing",
      "zh-cn": "北京"
    }
  },
  {
    "code": "shanghai",
    "names": {
      "vi": "Thượng Hải",
      "en": "Shanghai",
      "zh-cn": "上海"
    }
  },
  {
    "code": "zhejiang",
    "names": {
      "vi": "Chiết Giang",
      "en": "Zhejiang",
      "zh-cn": "浙江"
    }
  },
  {
    "code": "hubei",
    "names": {
      "vi": "Hồ Bắc",
      "en": "Hubei",
      "zh-cn": "湖北"
    }
  },
  {
    "code": "jiangsu",
    "names": {
      "vi": "Giang Tô",
      "en": "Jiangsu",
      "zh-cn": "江苏"
    }
  },
  {
    "code": "fujian",
    "names": {
      "vi": "Phúc Kiến",
      "en": "Fujian",
      "zh-cn": "福建"
    }
  },
  {
    "code": "sichuan",
    "names": {
      "vi": "Tứ Xuyên",
      "en": "Sichuan",
      "zh-cn": "四川"
    }
  },
  {
    "code": "guangdong",
    "names": {
      "vi": "Quảng Đông",
      "en": "Guangdong",
      "zh-cn": "广东"
    }
  },
  {
    "code": "heilongjiang",
    "names": {
      "vi": "Hắc Long Giang",
      "en": "Heilongjiang",
      "zh-cn": "黑龙江"
    }
  }
]'::jsonb) as fixture(code text, names jsonb)
on conflict (code) do nothing;

insert into public.cities (code, province_id, names)
select fixture.code, province.id, fixture.names
from jsonb_to_recordset('[
  {
    "code": "beijing",
    "names": {
      "vi": "Bắc Kinh",
      "en": "Beijing",
      "zh-cn": "北京"
    },
    "province": "beijing"
  },
  {
    "code": "shanghai",
    "names": {
      "vi": "Thượng Hải",
      "en": "Shanghai",
      "zh-cn": "上海"
    },
    "province": "shanghai"
  },
  {
    "code": "hangzhou",
    "names": {
      "vi": "Hàng Châu",
      "en": "Hangzhou",
      "zh-cn": "杭州"
    },
    "province": "zhejiang"
  },
  {
    "code": "wuhan",
    "names": {
      "vi": "Vũ Hán",
      "en": "Wuhan",
      "zh-cn": "武汉"
    },
    "province": "hubei"
  },
  {
    "code": "nanjing",
    "names": {
      "vi": "Nam Kinh",
      "en": "Nanjing",
      "zh-cn": "南京"
    },
    "province": "jiangsu"
  },
  {
    "code": "xiamen",
    "names": {
      "vi": "Hạ Môn",
      "en": "Xiamen",
      "zh-cn": "厦门"
    },
    "province": "fujian"
  },
  {
    "code": "chengdu",
    "names": {
      "vi": "Thành Đô",
      "en": "Chengdu",
      "zh-cn": "成都"
    },
    "province": "sichuan"
  },
  {
    "code": "guangzhou",
    "names": {
      "vi": "Quảng Châu",
      "en": "Guangzhou",
      "zh-cn": "广州"
    },
    "province": "guangdong"
  },
  {
    "code": "harbin",
    "names": {
      "vi": "Cáp Nhĩ Tân",
      "en": "Harbin",
      "zh-cn": "哈尔滨"
    },
    "province": "heilongjiang"
  }
]'::jsonb) as fixture(code text, province text, names jsonb)
join public.provinces province on province.code = fixture.province
on conflict (code) do nothing;

insert into public.majors (code, names)
select code, names from jsonb_to_recordset('[
  {
    "code": "engineering",
    "names": {
      "vi": "Kỹ thuật & công nghệ",
      "en": "Engineering & technology",
      "zh-cn": "工程与技术"
    }
  },
  {
    "code": "economics",
    "names": {
      "vi": "Kinh tế & quản trị",
      "en": "Economics & management",
      "zh-cn": "经济与管理"
    }
  },
  {
    "code": "languages",
    "names": {
      "vi": "Ngôn ngữ & nhân văn",
      "en": "Languages & humanities",
      "zh-cn": "语言与人文"
    }
  },
  {
    "code": "education",
    "names": {
      "vi": "Giáo dục",
      "en": "Education",
      "zh-cn": "教育学"
    }
  },
  {
    "code": "medicine",
    "names": {
      "vi": "Y khoa & sức khỏe",
      "en": "Medicine & health",
      "zh-cn": "医学与健康"
    }
  },
  {
    "code": "science",
    "names": {
      "vi": "Khoa học tự nhiên",
      "en": "Natural sciences",
      "zh-cn": "自然科学"
    }
  }
]'::jsonb) as fixture(code text, names jsonb)
on conflict (code) do nothing;

create temporary table cep_seed_schools on commit drop as
select * from jsonb_to_recordset('[
  {
    "slug": "tsinghua-university",
    "city": "beijing",
    "institution_type": "public",
    "official_website": "https://www.tsinghua.edu.cn/en/",
    "classification_codes": [
      "985",
      "211",
      "double"
    ],
    "display_order": 1,
    "featured_rank": 1,
    "sample_filters": {
      "degree": [
        "bachelor",
        "master",
        "doctorate"
      ],
      "major": [
        "engineering",
        "science",
        "economics"
      ],
      "instruction": [
        "chinese",
        "english"
      ],
      "scholarshipType": [
        "csc",
        "university"
      ]
    },
    "names": {
      "vi": "Đại học Thanh Hoa",
      "en": "Tsinghua University",
      "zh-cn": "清华大学"
    },
    "overview_vi": "Khám phá các hướng học tập về kỹ thuật, khoa học và quản trị tại Bắc Kinh. Thanh Hoa là điểm bắt đầu để tìm hiểu môi trường nghiên cứu và các lựa chọn đào tạo liên ngành.",
    "cover": "/images/campus-1.webp",
    "wide_cover": "/images/campus-1-wide.webp"
  },
  {
    "slug": "peking-university",
    "city": "beijing",
    "institution_type": "public",
    "official_website": "https://english.pku.edu.cn/",
    "classification_codes": [
      "985",
      "211",
      "double"
    ],
    "display_order": 2,
    "featured_rank": 2,
    "sample_filters": {
      "degree": [
        "language",
        "bachelor",
        "master",
        "doctorate"
      ],
      "major": [
        "languages",
        "science",
        "economics"
      ],
      "instruction": [
        "chinese",
        "english"
      ],
      "scholarshipType": [
        "csc",
        "university"
      ]
    },
    "names": {
      "vi": "Đại học Bắc Kinh",
      "en": "Peking University",
      "zh-cn": "北京大学"
    },
    "overview_vi": "Tìm hiểu môi trường đại học tại Bắc Kinh với các hướng đào tạo từ khoa học tự nhiên đến ngôn ngữ, nhân văn và kinh tế.",
    "cover": "/images/campus-2.webp",
    "wide_cover": null
  },
  {
    "slug": "fudan-university",
    "city": "shanghai",
    "institution_type": "public",
    "official_website": "https://www.fudan.edu.cn/en/",
    "classification_codes": [
      "985",
      "211",
      "double"
    ],
    "display_order": 3,
    "featured_rank": 3,
    "sample_filters": {
      "degree": [
        "bachelor",
        "master",
        "doctorate"
      ],
      "major": [
        "economics",
        "languages",
        "medicine"
      ],
      "instruction": [
        "chinese",
        "english"
      ],
      "scholarshipType": [
        "csc",
        "provincial"
      ]
    },
    "names": {
      "vi": "Đại học Phúc Đán",
      "en": "Fudan University",
      "zh-cn": "复旦大学"
    },
    "overview_vi": "Một lựa chọn để tìm hiểu các hướng học về kinh tế, nhân văn và y khoa tại Thượng Hải, nơi có nhiều cơ hội tiếp xúc với môi trường quốc tế.",
    "cover": "/images/campus-3.webp",
    "wide_cover": null
  },
  {
    "slug": "zhejiang-university",
    "city": "hangzhou",
    "institution_type": "public",
    "official_website": "https://www.zju.edu.cn/english/",
    "classification_codes": [
      "985",
      "211",
      "double"
    ],
    "display_order": 4,
    "featured_rank": null,
    "sample_filters": {
      "degree": [
        "bachelor",
        "master",
        "doctorate"
      ],
      "major": [
        "engineering",
        "science",
        "medicine"
      ],
      "instruction": [
        "chinese",
        "english"
      ],
      "scholarshipType": [
        "csc",
        "university"
      ]
    },
    "names": {
      "vi": "Đại học Chiết Giang",
      "en": "Zhejiang University",
      "zh-cn": "浙江大学"
    },
    "overview_vi": "Khám phá các hướng đào tạo về công nghệ, khoa học và y khoa tại Hàng Châu, một điểm đến du học ở vùng Giang Nam.",
    "cover": "/images/campus-4.webp",
    "wide_cover": null
  },
  {
    "slug": "wuhan-university",
    "city": "wuhan",
    "institution_type": "public",
    "official_website": "https://en.whu.edu.cn/",
    "classification_codes": [
      "985",
      "211",
      "double"
    ],
    "display_order": 5,
    "featured_rank": null,
    "sample_filters": {
      "degree": [
        "language",
        "bachelor",
        "master",
        "doctorate"
      ],
      "major": [
        "science",
        "engineering",
        "languages"
      ],
      "instruction": [
        "chinese",
        "english"
      ],
      "scholarshipType": [
        "csc",
        "university"
      ]
    },
    "names": {
      "vi": "Đại học Vũ Hán",
      "en": "Wuhan University",
      "zh-cn": "武汉大学"
    },
    "overview_vi": "Tìm hiểu một môi trường đào tạo đa ngành ở Vũ Hán, với các hướng tham khảo từ khoa học tự nhiên đến kỹ thuật và nhân văn.",
    "cover": "/images/campus-5.webp",
    "wide_cover": null
  },
  {
    "slug": "nanjing-university",
    "city": "nanjing",
    "institution_type": "public",
    "official_website": "https://www.nju.edu.cn/en/",
    "classification_codes": [
      "985",
      "211",
      "double"
    ],
    "display_order": 6,
    "featured_rank": null,
    "sample_filters": {
      "degree": [
        "bachelor",
        "master",
        "doctorate"
      ],
      "major": [
        "science",
        "languages",
        "education"
      ],
      "instruction": [
        "chinese"
      ],
      "scholarshipType": [
        "csc",
        "university"
      ]
    },
    "names": {
      "vi": "Đại học Nam Kinh",
      "en": "Nanjing University",
      "zh-cn": "南京大学"
    },
    "overview_vi": "Tìm hiểu các hướng nghiên cứu khoa học và nhân văn tại Nam Kinh, thành phố có lịch sử lâu đời và nhiều cơ sở giáo dục đại học.",
    "cover": "/images/campus-6.webp",
    "wide_cover": null
  },
  {
    "slug": "shanghai-jiao-tong-university",
    "city": "shanghai",
    "institution_type": "public",
    "official_website": "https://en.sjtu.edu.cn/",
    "classification_codes": [
      "985",
      "211",
      "double"
    ],
    "display_order": 7,
    "featured_rank": null,
    "sample_filters": {
      "degree": [
        "bachelor",
        "master",
        "doctorate"
      ],
      "major": [
        "engineering",
        "medicine",
        "economics"
      ],
      "instruction": [
        "chinese",
        "english"
      ],
      "scholarshipType": [
        "csc",
        "university"
      ]
    },
    "names": {
      "vi": "Đại học Giao thông Thượng Hải",
      "en": "Shanghai Jiao Tong University",
      "zh-cn": "上海交通大学"
    },
    "overview_vi": "Tham khảo các hướng học kỹ thuật, y khoa và quản trị trong môi trường đại học tại Thượng Hải.",
    "cover": "/images/campus-4.webp",
    "wide_cover": null
  },
  {
    "slug": "beijing-normal-university",
    "city": "beijing",
    "institution_type": "public",
    "official_website": "https://english.bnu.edu.cn/",
    "classification_codes": [
      "985",
      "211",
      "double"
    ],
    "display_order": 8,
    "featured_rank": null,
    "sample_filters": {
      "degree": [
        "bachelor",
        "master",
        "doctorate"
      ],
      "major": [
        "education",
        "languages",
        "science"
      ],
      "instruction": [
        "chinese"
      ],
      "scholarshipType": [
        "csc",
        "university"
      ]
    },
    "names": {
      "vi": "Đại học Sư phạm Bắc Kinh",
      "en": "Beijing Normal University",
      "zh-cn": "北京师范大学"
    },
    "overview_vi": "Tìm hiểu các hướng học liên quan đến giáo dục, ngôn ngữ và khoa học tại thủ đô Bắc Kinh.",
    "cover": "/images/campus-6.webp",
    "wide_cover": null
  },
  {
    "slug": "xiamen-university",
    "city": "xiamen",
    "institution_type": "public",
    "official_website": "https://en.xmu.edu.cn/",
    "classification_codes": [
      "985",
      "211",
      "double"
    ],
    "display_order": 9,
    "featured_rank": null,
    "sample_filters": {
      "degree": [
        "language",
        "bachelor",
        "master",
        "doctorate"
      ],
      "major": [
        "economics",
        "science",
        "languages"
      ],
      "instruction": [
        "chinese",
        "english"
      ],
      "scholarshipType": [
        "csc",
        "provincial",
        "university"
      ]
    },
    "names": {
      "vi": "Đại học Hạ Môn",
      "en": "Xiamen University",
      "zh-cn": "厦门大学"
    },
    "overview_vi": "Khám phá các lựa chọn về kinh tế, khoa học và nhân văn tại Hạ Môn, thành phố ven biển thuộc tỉnh Phúc Kiến.",
    "cover": "/images/campus-6.webp",
    "wide_cover": null
  },
  {
    "slug": "sichuan-university",
    "city": "chengdu",
    "institution_type": "public",
    "official_website": "https://en.scu.edu.cn/",
    "classification_codes": [
      "985",
      "211",
      "double"
    ],
    "display_order": 10,
    "featured_rank": null,
    "sample_filters": {
      "degree": [
        "bachelor",
        "master",
        "doctorate"
      ],
      "major": [
        "medicine",
        "engineering",
        "languages"
      ],
      "instruction": [
        "chinese",
        "english"
      ],
      "scholarshipType": [
        "csc",
        "university"
      ]
    },
    "names": {
      "vi": "Đại học Tứ Xuyên",
      "en": "Sichuan University",
      "zh-cn": "四川大学"
    },
    "overview_vi": "Tham khảo các hướng học về y khoa, kỹ thuật và nhân văn trong môi trường đa ngành tại Thành Đô.",
    "cover": "/images/campus-5.webp",
    "wide_cover": null
  },
  {
    "slug": "sun-yat-sen-university",
    "city": "guangzhou",
    "institution_type": "public",
    "official_website": "https://www.sysu.edu.cn/sysuen/",
    "classification_codes": [
      "985",
      "211",
      "double"
    ],
    "display_order": 11,
    "featured_rank": null,
    "sample_filters": {
      "degree": [
        "bachelor",
        "master",
        "doctorate"
      ],
      "major": [
        "medicine",
        "science",
        "economics"
      ],
      "instruction": [
        "chinese",
        "english"
      ],
      "scholarshipType": [
        "csc",
        "provincial",
        "university"
      ]
    },
    "names": {
      "vi": "Đại học Trung Sơn",
      "en": "Sun Yat-sen University",
      "zh-cn": "中山大学"
    },
    "overview_vi": "Khám phá các hướng đào tạo về sức khỏe, khoa học và kinh tế tại Quảng Châu.",
    "cover": "/images/campus-3.webp",
    "wide_cover": null
  },
  {
    "slug": "harbin-institute-of-technology",
    "city": "harbin",
    "institution_type": "public",
    "official_website": "https://en.hit.edu.cn/",
    "classification_codes": [
      "985",
      "211",
      "double"
    ],
    "display_order": 12,
    "featured_rank": null,
    "sample_filters": {
      "degree": [
        "bachelor",
        "master",
        "doctorate"
      ],
      "major": [
        "engineering",
        "science"
      ],
      "instruction": [
        "chinese",
        "english"
      ],
      "scholarshipType": [
        "csc",
        "university"
      ]
    },
    "names": {
      "vi": "Đại học Công nghiệp Cáp Nhĩ Tân",
      "en": "Harbin Institute of Technology",
      "zh-cn": "哈尔滨工业大学"
    },
    "overview_vi": "Tìm hiểu các hướng kỹ thuật và khoa học tại Cáp Nhĩ Tân, một điểm đến đại học ở Đông Bắc Trung Quốc.",
    "cover": "/images/campus-2.webp",
    "wide_cover": null
  },
  {
    "slug": "beijing-foreign-studies-university",
    "city": "beijing",
    "institution_type": "public",
    "official_website": "https://en.bfsu.edu.cn/",
    "classification_codes": [
      "211",
      "double"
    ],
    "display_order": 13,
    "featured_rank": null,
    "sample_filters": {
      "degree": [
        "language",
        "bachelor",
        "master"
      ],
      "major": [
        "languages",
        "education",
        "economics"
      ],
      "instruction": [
        "chinese",
        "english"
      ],
      "scholarshipType": [
        "csc",
        "university"
      ]
    },
    "names": {
      "vi": "Đại học Ngoại ngữ Bắc Kinh",
      "en": "Beijing Foreign Studies University",
      "zh-cn": "北京外国语大学"
    },
    "overview_vi": "Tham khảo môi trường học ngoại ngữ và giao tiếp liên văn hóa tại Bắc Kinh.",
    "cover": "/images/campus-1.webp",
    "wide_cover": null
  },
  {
    "slug": "chengdu-neusoft-university",
    "city": "chengdu",
    "institution_type": "private",
    "official_website": null,
    "classification_codes": [],
    "display_order": 14,
    "featured_rank": null,
    "sample_filters": {
      "degree": [
        "bachelor"
      ],
      "major": [
        "engineering",
        "economics"
      ],
      "instruction": [
        "chinese"
      ],
      "scholarshipType": [
        "other"
      ]
    },
    "names": {
      "vi": "Đại học Neusoft Thành Đô",
      "en": "Chengdu Neusoft University",
      "zh-cn": "成都东软学院"
    },
    "overview_vi": "Lựa chọn minh họa để thử bộ lọc trường tư thục và nhóm ngành công nghệ tại Thành Đô.",
    "cover": "/images/campus-4.webp",
    "wide_cover": null
  }
]'::jsonb) as fixture(
  slug text, city text, institution_type text, official_website text, classification_codes text[],
  display_order integer, featured_rank integer, sample_filters jsonb, names jsonb, overview_vi text,
  cover text, wide_cover text
);

create temporary table cep_seed_new (id uuid primary key, slug text not null) on commit drop;
with new_universities as (
  insert into public.universities (slug)
  select slug from cep_seed_schools
  on conflict (slug) do nothing
  returning id, slug
)
insert into cep_seed_new (id, slug)
select id, slug from new_universities;

-- A rerun leaves existing fixtures and any editorial revisions untouched.
do $$
begin
  if exists (
    select 1 from cep_seed_schools fixture
    join public.universities school on school.slug = fixture.slug
    where not exists (select 1 from cep_seed_new fresh where fresh.id = school.id)
      and not exists (
        select 1 from public.university_revisions r
        where r.university_id = school.id and r.version_no = 1 and r.development_sample
      )
  ) then
    raise exception 'University seed conflicts with an existing non-fixture slug';
  end if;

  if exists (
    select 1 from cep_seed_schools fixture
    left join public.cities city on city.code = fixture.city
    where city.id is null
  ) then
    raise exception 'University seed references a missing city';
  end if;
end;
$$;

insert into public.university_revisions (
  university_id, city_id, institution_type, classification_codes, official_website,
  display_order, featured_rank, development_sample, sample_filters
)
select fresh.id, city.id, fixture.institution_type, fixture.classification_codes, fixture.official_website,
       fixture.display_order, fixture.featured_rank, true, fixture.sample_filters
from cep_seed_new fresh
join cep_seed_schools fixture on fixture.slug = fresh.slug
join public.cities city on city.code = fixture.city;

insert into public.university_translations (revision_id, locale, name, overview)
select r.id, translation.locale, translation.name,
       case when translation.locale = 'vi' then fixture.overview_vi end
from cep_seed_new fresh
join public.university_revisions r on r.university_id = fresh.id and r.version_no = 1
join cep_seed_schools fixture on fixture.slug = fresh.slug
cross join lateral jsonb_each_text(fixture.names) as translation(locale, name);

insert into public.university_media (revision_id, kind, asset_url, is_illustrative)
select r.id, media.kind, media.asset_url, true
from cep_seed_new fresh
join public.university_revisions r on r.university_id = fresh.id and r.version_no = 1
join cep_seed_schools fixture on fixture.slug = fresh.slug
cross join lateral (values ('cover', fixture.cover), ('wide_cover', fixture.wide_cover)) as media(kind, asset_url)
where media.asset_url is not null;

commit;
