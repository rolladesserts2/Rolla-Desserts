/**
 * ROLLA DESSERTS — Blocks Panel
 *
 * Renders the grid of draggable block tiles. Handles drag start and
 * communicates with the selection overlay for drop zone highlighting.
 */

export function initBlocksPanel(container, { content, markDirty, generateEditId }) {
  if (!container) return;

  const lang = document.documentElement.lang === 'ar' ? 'ar' : 'en';
  const t = (key) => {
    const dict = {
      en: {
        layout: 'Layout',
        content: 'Content',
        dynamic: 'Dynamic',
        columns: 'Columns',
        grid: 'Grid',
        container: 'Container',
        hero: 'Hero / Intro',
        text: 'Text',
        image: 'Image',
        video: 'Video',
        divider: 'Divider',
        spacer: 'Spacer',
        button: 'Button',
        icon: 'Icon',
        badge: 'Badge',
        alert: 'Alert',
        card: 'Card',
        accordion: 'Accordion',
        blockquote: 'Blockquote',
        progress: 'Progress Bar',
        rating: 'Rating',
        share: 'Share',
        socialLinks: 'Social Links',
        countdown: 'Countdown',
        map: 'Map',
        newsletter: 'Newsletter',
        featuredProducts: 'Featured Products',
        productsGrid: 'Products Grid',
        categoryTabs: 'Category Tabs',
        reviews: 'Reviews',
        team: 'Team / People',
        gallery: 'Gallery',
        faq: 'FAQ',
        banner: 'Banner',
        events: 'Events',
        contactForm: 'Contact Form',
        socialFeed: 'Social Feed',
        dragHint: 'Drag onto page',
      },
      ar: {
        layout: 'التخطيط',
        content: 'المحتوى',
        dynamic: 'ديناميكي',
        columns: 'أعمدة',
        grid: 'شبكة',
        container: 'حاوية',
        hero: 'بطل / مقدمة',
        text: 'نص',
        image: 'صورة',
        video: 'فيديو',
        divider: 'فاصل',
        spacer: 'مسافة',
        button: 'زر',
        icon: 'أيقونة',
        badge: 'شارة',
        alert: 'تنبيه',
        card: 'بطاقة',
        accordion: 'أكورديون',
        blockquote: 'اقتباس',
        progress: 'شريط تقدم',
        rating: 'تقييم',
        share: 'مشاركة',
        socialLinks: 'روابط اجتماعية',
        countdown: 'عد تنازلي',
        map: 'خريطة',
        newsletter: 'نشرة بريدية',
        featuredProducts: 'منتجات مميزة',
        productsGrid: 'شبكة منتجات',
        categoryTabs: 'أشرطة الفئات',
        reviews: 'تقييمات',
        team: 'فريق / أشخاص',
        gallery: 'معرض',
        faq: 'أسئلة شائعة',
        banner: 'بانر',
        events: 'فعاليات',
        contactForm: 'نموذج تواصل',
        socialFeed: 'تغذية اجتماعية',
        dragHint: 'اسحب إلى الصفحة',
      },
    };
    return dict[lang][key] || key;
  };

  const blockCategories = [
    {
      id: 'layout',
      label: t('layout'),
      blocks: [
        { type: 'columns', label: t('columns'), icon: columnsIcon, cols: [1, 2, 3, 4] },
        { type: 'grid', label: t('grid'), icon: gridIcon },
        { type: 'container', label: t('container'), icon: containerIcon },
      ],
    },
    {
      id: 'content',
      label: t('content'),
      blocks: [
        { type: 'hero', label: t('hero'), icon: heroIcon },
        { type: 'text', label: t('text'), icon: textIcon },
        { type: 'image', label: t('image'), icon: imageIcon },
        { type: 'video', label: t('video'), icon: videoIcon },
        { type: 'divider', label: t('divider'), icon: dividerIcon },
        { type: 'spacer', label: t('spacer'), icon: spacerIcon },
        { type: 'button', label: t('button'), icon: buttonIcon },
        { type: 'icon', label: t('icon'), icon: iconIcon },
        { type: 'badge', label: t('badge'), icon: badgeIcon },
        { type: 'alert', label: t('alert'), icon: alertIcon },
        { type: 'card', label: t('card'), icon: cardIcon },
        { type: 'accordion', label: t('accordion'), icon: accordionIcon },
        { type: 'blockquote', label: t('blockquote'), icon: blockquoteIcon },
        { type: 'progress', label: t('progress'), icon: progressIcon },
        { type: 'rating', label: t('rating'), icon: ratingIcon },
        { type: 'share', label: t('share'), icon: shareIcon },
        { type: 'socialLinks', label: t('socialLinks'), icon: socialLinksIcon },
        { type: 'countdown', label: t('countdown'), icon: countdownIcon },
        { type: 'map', label: t('map'), icon: mapIcon },
        { type: 'newsletter', label: t('newsletter'), icon: newsletterIcon },
      ],
    },
    {
      id: 'dynamic',
      label: t('dynamic'),
      blocks: [
        { type: 'featuredProducts', label: t('featuredProducts'), icon: featuredIcon },
        { type: 'productsGrid', label: t('productsGrid'), icon: productsGridIcon },
        { type: 'categoryTabs', label: t('categoryTabs'), icon: categoryTabsIcon },
        { type: 'reviews', label: t('reviews'), icon: reviewsIcon },
        { type: 'team', label: t('team'), icon: teamIcon },
        { type: 'gallery', label: t('gallery'), icon: galleryIcon },
        { type: 'faq', label: t('faq'), icon: faqIcon },
        { type: 'banner', label: t('banner'), icon: bannerIcon },
        { type: 'events', label: t('events'), icon: eventsIcon },
        { type: 'contactForm', label: t('contactForm'), icon: contactFormIcon },
        { type: 'socialFeed', label: t('socialFeed'), icon: socialFeedIcon },
      ],
    },
  ];

  container.innerHTML = blockCategories
    .map((cat) => `
      <div class="editor-block-category">
        <h3 class="editor-block-category__title">${cat.label}</h3>
        <div class="editor-block-grid" role="list">
          ${cat.blocks
            .map((block) => `
              <button type="button" class="editor-block-tile" role="listitem" draggable="true"
                data-block-type="${block.type}" data-block-subtype="${block.cols ? block.cols.join(',') : ''}"
                aria-label="${block.label}">
                <span class="editor-block-tile__icon">${block.icon}</span>
                <span class="editor-block-tile__label">${block.label}</span>
              </button>
            `)
            .join('')}
        </div>
      </div>
    `)
    .join('');

  // Drag start
  container.addEventListener('dragstart', (e) => {
    const tile = e.target.closest('.editor-block-tile');
    if (!tile) return;
    const type = tile.dataset.blockType;
    const subtype = tile.dataset.blockSubtype;
    e.dataTransfer.setData('application/x-rolla-block', JSON.stringify({ type, subtype }));
    e.dataTransfer.effectAllowed = 'copy';
    tile.classList.add('dragging');
  });

  container.addEventListener('dragend', (e) => {
    const tile = e.target.closest('.editor-block-tile');
    if (tile) tile.classList.remove('dragging');
  });

  // Click to insert at end of page (fallback for touch)
  container.addEventListener('click', (e) => {
    const tile = e.target.closest('.editor-block-tile');
    if (!tile) return;
    insertBlockAtEnd(tile.dataset.blockType, tile.dataset.blockSubtype);
  });

  function insertBlockAtEnd(type, subtype) {
    const main = document.querySelector('main') || document.body;
    const html = generateBlockHTML(type, subtype);
    if (!html) return;

    const wrapper = document.createElement('div');
    wrapper.innerHTML = html.trim();
    const block = wrapper.firstElementChild;
    if (!block) return;

    // Assign edit IDs
    assignEditIds(block);

    main.appendChild(block);
    markDirty();
  }

  function generateBlockHTML(type, subtype) {
    const editId = generateEditId();
    const colCount = subtype ? subtype.split(',')[0] : '1';

    switch (type) {
      case 'columns':
        return `
          <section class="editor-section" data-edit-id="${editId}" data-edit-type="section">
            <div class="editor-section__inner">
              ${Array.from({ length: parseInt(colCount) }, (_, i) => `
                <div class="editor-column" data-edit-id="${generateEditId()}" data-edit-type="column" style="flex: 1;">
                  <div class="editor-column__dropzone" data-dropzone="column"></div>
                </div>
              `).join('')}
            </div>
          </section>
        `;
      case 'container':
        return `
          <section class="editor-section" data-edit-id="${editId}" data-edit-type="section">
            <div class="editor-section__inner">
              <div class="editor-column" data-edit-id="${generateEditId()}" data-edit-type="column">
                <div class="editor-column__dropzone" data-dropzone="column"></div>
              </div>
            </div>
          </section>
        `;
      case 'hero':
        return `
          <section class="editor-section editor-section--hero" data-edit-id="${editId}" data-edit-type="section">
            <div class="editor-section__inner">
              <div class="editor-column" data-edit-id="${generateEditId()}" data-edit-type="column">
                <div class="hero-content" data-edit-id="${generateEditId()}" data-edit-type="hero">
                  <h1 contenteditable="true" data-edit-id="${generateEditId()}" data-edit-type="text" class="hero-title">Hero Title</h1>
                  <p contenteditable="true" data-edit-id="${generateEditId()}" data-edit-type="text" class="hero-subtitle">Hero subtitle goes here.</p>
                  <div class="hero-actions" data-edit-id="${generateEditId()}" data-edit-type="button-group">
                    <button type="button" class="btn btn-primary" data-edit-id="${generateEditId()}" data-edit-type="button">Primary Action</button>
                    <button type="button" class="btn btn-ghost" data-edit-id="${generateEditId()}" data-edit-type="button">Secondary</button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        `;
      case 'text':
        return `
          <section class="editor-section" data-edit-id="${editId}" data-edit-type="section">
            <div class="editor-section__inner">
              <div class="editor-column" data-edit-id="${generateEditId()}" data-edit-type="column">
                <div contenteditable="true" data-edit-id="${generateEditId()}" data-edit-type="text" class="editor-text-block">
                  <p>Click to edit this text.</p>
                </div>
              </div>
            </div>
          </section>
        `;
      case 'image':
        return `
          <section class="editor-section" data-edit-id="${editId}" data-edit-type="section">
            <div class="editor-section__inner">
              <div class="editor-column" data-edit-id="${generateEditId()}" data-edit-type="column">
                <figure class="editor-image-block" data-edit-id="${generateEditId()}" data-edit-type="image">
                  <img src="assets/images/rolla/og-rolla.jpg" alt="Image" />
                  <figcaption contenteditable="true" data-edit-id="${generateEditId()}" data-edit-type="text">Caption</figcaption>
                </figure>
              </div>
            </div>
          </section>
        `;
      case 'featuredProducts':
        return `
          <section class="editor-section" data-edit-id="${editId}" data-edit-type="section">
            <div class="editor-section__inner">
              <div class="editor-column" data-edit-id="${generateEditId()}" data-edit-type="column">
                <div class="editor-featured-products" data-edit-id="${generateEditId()}" data-edit-type="featured-products">
                  <h2 contenteditable="true" data-edit-id="${generateEditId()}" data-edit-type="text">Featured Products</h2>
                  <div class="dish-grid" data-dropzone="featured-products"></div>
                </div>
              </div>
            </div>
          </section>
        `;
      default:
        return `
          <section class="editor-section" data-edit-id="${editId}" data-edit-type="section">
            <div class="editor-section__inner">
              <div class="editor-column" data-edit-id="${generateEditId()}" data-edit-type="column">
                <div data-edit-id="${generateEditId()}" data-edit-type="${type}">${type} block</div>
              </div>
            </div>
          </section>
        `;
    }
  }

  function assignEditIds(element) {
    if (element.dataset.editId) return;
    element.dataset.editId = generateEditId();
    if (!element.dataset.editType) element.dataset.editType = 'block';
    element.querySelectorAll('[data-edit-type]').forEach((el) => {
      if (!el.dataset.editId) el.dataset.editId = generateEditId();
    });
  }
}

// SVG Icons (inline)
function columnsIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="18" rx="1"/><rect x="14" y="3" width="7" height="18" rx="1"/></svg>'; }
function gridIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>'; }
function containerIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>'; }
function heroIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>'; }
function textIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h10"/></svg>'; }
function imageIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>'; }
function videoIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="2" y="2" width="20" height="20" rx="2"/></svg>'; }
function dividerIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/></svg>'; }
function spacerIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>'; }
function buttonIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="9" width="18" height="6" rx="3"/></svg>'; }
function iconIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>'; }
function badgeIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3.9 12c0-1.7 1.3-3.1 3-3.5 1.8-.4 3.5-1 4.5-1.9V17.8c-1 .9-2.7 1.5-4.5 1.9-1.7.4-3-.9-3-3.3z"/></svg>'; }
function alertIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>'; }
function cardIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/></svg>'; }
function accordionIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M19 12H5"/></svg>'; }
function blockquoteIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V21c0 1.25.75 2 2 2h1"/></svg>'; }
function progressIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="10" width="20" height="4" rx="2"/><path d="M2 10h10"/></svg>'; }
function ratingIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'; }
function shareIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>'; }
function socialLinksIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/></svg>'; }
function countdownIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>'; }
function mapIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>'; }
function newsletterIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6L12 13L2 6"/></svg>'; }
function featuredIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'; }
function productsGridIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>'; }
function categoryTabsIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>'; }
function reviewsIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"/><path d="M12 6v6l4 2"/></svg>'; }
function teamIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'; }
function galleryIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M4 10h16M17 21v-4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v4"/></svg>'; }
function faqIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>'; }
function bannerIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/></svg>'; }
function eventsIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>'; }
function contactFormIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 6L2 6 2 18 22 18 22 6"/><path d="M22 6L12 13 2 6"/></svg>'; }
function socialFeedIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13h-7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2z"/><path d="M3 17v4a2 2 0 0 0 2 2h14"/><path d="M3 13h18"/></svg>'; }