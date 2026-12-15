import { randomUUID } from 'node:crypto';
import { loadWikiModule } from './wiki-test-loader.mjs';

// Synthetic, labeled records in the in-memory database only. Never uses a remote client.
export async function seedWikiUx(db, actors, city) {
  const { emptyDraft } = loadWikiModule('src/features/admin/wiki-model.ts');
  const major = (
    await db.query("insert into public.majors(code,names) values('qa-engineering',$1) returning id", [
      { vi: 'Kỹ thuật QA', en: 'QA Engineering', 'zh-cn': '测试工程' },
    ])
  ).rows[0].id;
  const as = (actor, work) =>
    db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor.id]);
      await tx.exec('set local role authenticated');
      return work(tx);
    });
  const get = async (tx, slug) =>
    (await tx.query('select public.wiki_get_revision($1,null) as data', [slug])).rows[0].data;
  const review = async (actor, slug, operation, note = null) =>
    as(actor, async (tx) => {
      const record = await get(tx, slug);
      await tx.query('select public.wiki_review_revision($1,$2,$3,$4)', [
        record.revision.id,
        record.revision.updated_at,
        operation,
        note,
      ]);
    });
  for (let i = 1; i <= 18; i++) {
    const slug = 'qa-university-' + String(i).padStart(2, '0');
    const draft = emptyDraft(),
      source = randomUUID(),
      program = randomUUID(),
      cycle = randomUUID();
    Object.assign(draft.fields, {
      city_id: city.id,
      institution_type: i % 3 ? 'public' : 'private',
      featured_rank: i <= 3 ? i : null,
      display_order: i,
      official_website: 'https://example.invalid/' + slug,
    });
    draft.content.university_translations = [
      ['vi', 'Đại học QA'],
      ['en', 'QA University'],
      ['zh-cn', '测试大学'],
    ].map(([locale, name]) => ({
      id: randomUUID(),
      locale,
      name: name + ' ' + String(i).padStart(2, '0'),
      overview:
        locale === 'vi'
          ? 'Dữ liệu kiểm thử cô lập. Trường minh họa để kiểm tra trải nghiệm tra cứu, học bổng và tuyển sinh. Không phải thông tin trường thật.'
          : locale === 'en'
            ? 'Isolated QA fixture for testing university research, admissions and scholarships. Not a real institution.'
            : '独立测试数据，非真实大学信息。',
      student_life: locale === 'vi' ? 'Nội dung minh họa cho kiểm thử giao diện.' : 'QA fixture content.',
    }));
    draft.content.content_sources = [
      {
        id: source,
        url: 'https://example.invalid/verified-qa',
        title: { vi: 'Nguồn kiểm thử', en: 'QA source' },
        verified_at: '2026-12-14',
      },
    ];
    draft.content.programs = [
      {
        id: program,
        name: { vi: 'Chương trình kỹ thuật QA', en: 'QA Engineering program' },
        major_id: major,
        degree_code: i % 2 ? 'bachelor' : 'master',
        instruction_codes: ['chinese', 'english'],
        duration_months: 48,
        source_id: source,
      },
    ];
    draft.content.admission_cycles = [
      {
        id: cycle,
        label: { vi: 'Kỳ tuyển sinh QA', en: 'QA intake' },
        admission_year: 2027,
        program_id: program,
        source_id: source,
      },
    ];
    draft.content.admission_requirements = [
      {
        id: randomUUID(),
        cycle_id: cycle,
        requirement: {
          vi: 'HSK 5 — dữ liệu QA, không dùng tư vấn.',
          en: 'HSK 5 — QA only, not admission advice.',
        },
        source_id: source,
      },
    ];
    if (i % 3)
      draft.content.scholarships = [
        {
          id: randomUUID(),
          name: { vi: 'Học bổng QA', en: 'QA scholarship' },
          type_code: 'university',
          details: { vi: 'Nội dung kiểm thử, cần đối chiếu nguồn thật.', en: 'Fixture only.' },
          source_id: source,
        },
      ];
    if (i % 4)
      draft.content.cost_items = [
        {
          id: randomUUID(),
          label: { vi: 'Học phí minh họa QA', en: 'QA tuition fixture' },
          amount: 18000 + i * 1000,
          currency: 'CNY',
          period: 'year',
          category: 'tuition',
          cycle_id: cycle,
          source_id: source,
        },
      ];
    draft.content.housing_options = [
      {
        id: randomUUID(),
        name: { vi: 'Chỗ ở QA', en: 'QA housing' },
        details: { vi: 'Dữ liệu kiểm thử.', en: 'Test data.' },
        source_id: source,
      },
    ];
    draft.content.required_documents = [
      { id: randomUUID(), name: { vi: 'Hồ sơ QA', en: 'QA documents' }, source_id: source },
    ];
    await as(actors[0], (tx) =>
      tx.query('select public.wiki_save_draft($1,null,null,$2,$3)', [slug, draft.fields, draft.content])
    );
    if (i <= 15) await review(actors[0], slug, 'submit');
    if (i <= 12) {
      await review(actors[1], slug, 'approve');
      await review(actors[1], slug, 'publish');
    }
    if (i === 1 || i === 2) {
      await as(actors[0], async (tx) => {
        const record = await get(tx, slug);
        await tx.query('select public.wiki_copy_draft($1,$2)', [slug, record.revision.id]);
        const copy = await get(tx, slug);
        copy.content.university_translations.find((row) => row.locale === 'vi').overview +=
          ' Bổ sung thông tin cho lần duyệt mới.';
        await tx.query('select public.wiki_save_draft($1,$2,$3,$4,$5)', [
          slug,
          copy.revision.id,
          copy.revision.updated_at,
          copy.revision,
          copy.content,
        ]);
      });
      if (i === 2)
        await review(
          actors[0],
          slug,
          'submit',
          'Đã bổ sung tổng quan; cần đối chiếu với bản đang công khai.'
        );
    }
  }
  await as(actors[2], async (tx) => {
    for (const slug of ['qa-university-01', 'qa-university-02'])
      await tx.query("select public.wiki_save_university($1,'save')", [slug]);
    for (const slug of ['qa-university-01', 'qa-university-02', 'qa-university-03'])
      await tx.query("select public.wiki_save_university($1,'visit')", [slug]);
  });
}
