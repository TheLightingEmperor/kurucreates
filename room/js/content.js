// content.js — everything the portfolio says, carried over from the flat site.
export const BRAND = { black: '#080808', white: '#F0EDE6', lime: '#C8FF47', film: '#FF3B4E', design: '#6EA8FF' };

export const ZONES = {
  home: { title: 'The Room', color: BRAND.white },
  videos: {
    title: 'Videos', kicker: '01 / Production', color: BRAND.film, classic: '/production/',
    blurb: 'Brand films, AI UGC ads, AI avatars and short-form, from concept to final cut. Story first, built to stop the scroll.',
    stats: [['100+', 'Projects delivered'], ['40+', 'Happy clients'], ['4.5/5', 'Average rating'], ['5+', 'Years creating']],
    hint: 'The edit bay. Pick anything on the console or the screen.',
  },
  ai: {
    title: 'AI agents', kicker: '03 / AI Agents', color: BRAND.lime, classic: '/ai/',
    blurb: "Agents, platforms and automations, built with AI harnesses like Claude and Codex. I'm not a traditional developer: I ship real systems without writing code the old way.",
    stats: [['9', 'New builds'], ['6', 'Voice providers wired'], ['6', 'More on the shelf'], ['3', 'Agents running daily']],
    hint: 'Mission control. Every screen is a live build; the shelf holds the early ones.',
  },
  design: {
    title: 'Design and 3D', kicker: '02 / Design', color: BRAND.design, classic: '/design/',
    blurb: 'Machines, worlds and interfaces. The 3D work is generated from Python, from meshes and rigs to rust and dial faces, so every piece can be rebuilt in seconds.',
    stats: [['3', 'Models you can spin'], ['36', 'Townsfolk in Dakiya'], ['49', 'Printable gauntlet parts'], ['2', 'Films in one HTML file each']],
    hint: 'The workbench. The models on it are the real ones.',
  },
  about: {
    title: 'Karan Kothari', kicker: 'About', color: BRAND.white,
    blurb: "I'm Karan Kothari. I make films for brands and creators, I design in 3D and on screen, and I build AI agents that run every day. Three separate practices, one room.",
  },
  contact: {
    title: 'Say hello', kicker: 'Contact', color: BRAND.white,
    blurb: 'A film, a design, an agent, or something that needs all three. Tell me what you have in mind.',
  },
};

const V = (vimeo, title, vertical = true) => ({ vimeo, title, vertical });
const Y = (yt, title) => ({ yt, title, vertical: false });

export const ITEMS = {
  // ---------------- videos ----------------
  'v-reel': {
    zone: 'videos', n: 'Now showing', kind: 'Showreel', title: 'The Craft',
    tagline: 'Long-form, sizzles and intros. Full-cycle creative production, from raw concept to final cut.',
    list: ['Short-form video', 'AI-powered video', 'AI avatar creation', 'Post-production & editing', 'Podcast editing', 'Content strategy'],
    videos: [V('1246371621', 'The Shannon Joy Show · Sizzle', false), V('1246371015', 'The Shannon Joy Show · Intro', false), V('1194046316', 'Featured cut', false), Y('806o6JuYfV8', 'Long-form edit 01'), Y('viV2QIcQuF4', 'Long-form edit 02'), Y('XUAMr7OczBQ', 'Long-form edit 03'), Y('ZtbaXo2iGcw', 'Long-form edit 04')],
  },
  'v-edits': { zone: 'videos', n: 'Reel 01', kind: 'Short-form', title: 'Video Edits', tagline: 'Scroll-stopping content built for Reels, TikTok and Shorts. Hook-first structure, punchy edits, platform-native delivery.', videos: [V('1246370852', 'Viral Video Agent reel'), V('1083246080', 'Edit 02'), V('1173877281', 'Edit 03'), V('1083244971', 'Edit 04')] },
  'v-ugc': { zone: 'videos', n: 'Reel 02', kind: 'Generative', title: 'AI UGC Ads', tagline: 'Generative video production. Cinematic output at a fraction of traditional production cost, with zero compromise on quality.', videos: [V('1207046438', 'AI UGC ad')] },
  'v-fun': { zone: 'videos', n: 'Reel 03', kind: 'Ads', title: 'Fun Business Ads', tagline: 'Ads for local businesses that people actually finish watching.', videos: [V('1200613228', 'Business ad 01'), V('1200613371', 'Business ad 02'), V('1200613626', 'Business ad 03')] },
  'v-avatars': { zone: 'videos', n: 'Reel 04', kind: 'Digital twins', title: 'AI Avatars', tagline: 'Deploy your digital twin: a lifelike avatar that speaks your brand and scales content production without you on camera.', videos: [V('1192831099', 'Avatar 01'), V('1192831196', 'Avatar 02'), V('1195335406', 'Avatar 03')] },
  'v-fashion': { zone: 'videos', n: 'Reel 05', kind: 'Ads', title: 'Fashion / Luxury Ads', tagline: 'Slow, glossy and deliberate. Product films for fashion and luxury brands.', videos: [V('1148366808', 'Luxury ad 01'), V('1144179006', 'Luxury ad 02'), V('1148280761', 'Luxury ad 03')] },
  'v-brand': { zone: 'videos', n: 'Spotlight', kind: 'Campaigns', title: 'Featured Brand Ads', tagline: 'Brand campaigns, cut for the big screen and the small one.', videos: [Y('vCfQQ-N21lU', 'Brand campaign 01'), Y('7Nm3rsyg7B0', 'Brand campaign 02'), Y('J53gwYYq__Q', 'Brand campaign 03'), Y('6YbFhpU9i40', 'Brand campaign 04')] },
  'v-love': {
    zone: 'videos', n: '★★★★★', kind: 'Client love', title: 'What They Say',
    quotes: [
      ['Karan just gets it. I had a bunch of random footage and zero idea of how to piece it together. Karan made it look like we had a plan all along.', 'Ben Carter', 'Founder, Ben Health'],
      ['We needed something fresh and dynamic for our campaign, and Karan Kothari delivered big time. Absolutely love working with him.', 'Paul Lopez', 'Realtor, Keller Williams Realty'],
      ["I used to spend hours editing my videos and they still didn't look half as good. Now I send him the raw stuff and he turns it into something people actually want to watch. Life. Saver.", 'Kate Hayes', 'YouTuber'],
    ],
  },

  // ---------------- AI agents (fresh off the bench) ----------------
  'a-harness': { zone: 'ai', n: 'N° 01', kind: 'Platform', status: 'In production', title: 'Multi-Agent AI Harness', body: "A multi-agent assistant platform. Talk to agents by text or hands-free voice and they act inside your apps: Gmail, Calendar, Notion, HubSpot, Asana. They search an organisation's own knowledge base and remember you across every conversation. Six swappable voice providers sit behind one relay, including Hindi through Sarvam, with free-model routing.", tags: ['LangGraph', 'Postgres + pgvector', 'WebRTC + WS relay', 'Composio tools', 'React 19', 'Render'], links: [{ label: 'Request a demo', zone: 'contact' }] },
  'a-browser': { zone: 'ai', n: 'N° 02', kind: 'Agent', status: 'Live · self-hosted', title: 'Browser Tasks Agent', body: 'Give it a goal in plain English and it drives a real headless Chrome: observes the page, plans each step with a small fast model, then clicks and types. Signed-in sessions are stored encrypted. When cloud hosting kept running out of memory, I moved the worker onto a Mac behind a free tunnel that registers itself.', tags: ['Headless Chromium', 'CDP', 'gpt-5.4-mini', 'Cloudflare Tunnel'] },
  'a-creative': { zone: 'ai', n: 'N° 03', kind: 'Platform', status: 'Live · client', title: 'Creative Intelligence', body: "An evidence-linked market dashboard plus a grounded research agent for a supplement brand heading into a national warehouse-club launch. Seven modules cover retail competition, what changed this week, creative opportunities, social buzz, competitor ads and the science. Every number traces back to a product, claim or study. The agent passed 19/19 on its eval set, and daily connectors pull new PubMed studies and YouTube, TikTok, Instagram and Reddit signals. I've already cloned it for a second product category.", tags: ['Express 5 + Drizzle', '22-table schema', 'ECharts', 'Tool-calling agent', 'Number guard', 'MCP server'] },
  'a-claims': { zone: 'ai', n: 'N° 04', kind: 'Agent', status: 'Built · internal', title: 'Viral Claim Checker', body: 'Paste a viral health video. It downloads and transcribes the clip, pulls out every claim, finds real papers on PubMed, and scores each claim with its reasoning and sources. If OpenAI fails, Gemini takes over on its own. A finder also surfaces trending US reels worth checking.', tags: ['Transcription', 'PubMed E-utils', 'LLM failover', 'CSV reports'] },
  'a-coach': { zone: 'ai', n: 'N° 05', kind: 'Agent', status: 'Runs daily', title: 'Sales Call Coach', body: "Every morning it reads yesterday's calls and skips anything that isn't a sale. Sales calls get a score out of 10, what went well, and what to do differently: missed questions, positioning, objections, next steps. Reviews are checked against the company playbook, filed in Notion, and it proposes new coaching rules.", tags: ['Zoom transcripts', 'Notion', 'Cloud routine', 'Self-improving rules'] },
  'a-momentum': { zone: 'ai', n: 'N° 06', kind: 'Agent', status: 'Runs daily', title: 'Relationship Momentum', body: 'Reviews existing CRM relationships alongside email, calendar, meeting notes and the news, then returns a short list of evidence-backed follow-up ideas, each one scored and sourced. It drops weak ideas rather than filling a quota. It ships as a portable skill, a platform module and a daily routine.', tags: ['HubSpot', 'Gmail + Calendar', 'Notion ledger', 'Scoring rubric'] },
  'a-creator': { zone: 'ai', n: 'N° 07', kind: 'Platform', status: 'Live · client', title: 'Creator Platform', body: "A marketing team's influencer spreadsheet, turned into a shared web app. It has current, prospect and active views, a real-versus-fake follower audit, and status pills that save for the whole team instantly. I built it from a spreadsheet and shipped it the same day.", tags: ['xlsx → data pipeline', 'Netlify Functions', 'Blobs storage'] },
  'a-edit': { zone: 'ai', n: 'N° 08', kind: 'Automation', status: 'Shipped reels', title: 'Agentic Video Edit', body: "A green-screen teleprompter take goes in and a finished vertical reel comes out. The editor is driven entirely by script through DaVinci Resolve's MCP: keyed and composited, 23 jump cuts with punch-ins, 11 Remotion motion-graphic overlays, emphasis titles and 96 timed captions. I wrote the house style down as a spec, so every reel follows the same rules.", tags: ['DaVinci Resolve MCP', 'Fusion comps', 'Remotion', 'Python pipeline'], links: [{ label: 'See the reels', item: 'v-edits' }] },
  'a-atelier': { zone: 'ai', n: 'N° 09', kind: 'Platform', status: 'On-device', title: 'Atelier · Local AI', body: 'A private chat interface for an open model running entirely on my laptop. It listens only on localhost, keeps conversations in the browser, has no cloud and no dependencies, and starts at login.', tags: ['Ollama', 'Streaming', 'Zero deps', 'launchd'] },
  // the shelf
  'a-recruit': { zone: 'ai', n: 'Shelf', kind: 'Platform', status: 'Client build', title: 'Recruitment Desk', body: 'A recruitment site with the back office attached: candidate and employer forms, a searchable database with eight hiring stages, owner and recruiter roles, Excel export and daily backups. Uploaded resumes are checked by file signature, so a renamed program is refused.', tags: ['Netlify Functions', 'Supabase', 'Excel export'] },
  'a-exec': { zone: 'ai', n: 'Shelf', kind: 'Dashboard', status: 'Live · private', title: 'Executive OS', body: "A command-center dashboard that pulls an operator's meetings, notes, pipeline, news and daily brief into one view.", tags: ['Private client build'] },
  'a-leadlens': { zone: 'ai', n: 'Shelf', kind: 'Research', status: 'Live', title: 'LeadLens', body: 'Source-backed research briefs from a contact list, or up to 100 recent public posts from a profile, exported to a clean CSV.', links: [{ label: 'Launch', href: 'https://leadlens-professional-research.onrender.com/', mode: 'new' }], tags: ['Password protected'] },
  'a-birthday': { zone: 'ai', n: 'Shelf', kind: 'Automation', status: 'Internal', title: 'Birthday Agent', body: 'It watches a contact sheet and sends a personalised birthday email on the day, every time.', tags: ['Not yet public'] },
  'a-mail': { zone: 'ai', n: 'Shelf', kind: 'Automation', status: 'Internal', title: 'Mass Email Agent', body: 'An Airtable-driven mail merge that sends personalised email at scale through Brevo.', tags: ['Not yet public'] },
  'a-zoom': { zone: 'ai', n: 'Shelf', kind: 'Automation', status: 'Internal', title: 'Zoom → Notion', body: 'It pulls the notes from every Zoom call, cleans them up and files them in Notion on a schedule.', tags: ['Not yet public'] },

  // ---------------- design & 3D ----------------
  'd-virat': {
    zone: 'design', n: 'New', kind: '3D · Film', status: 'Plays in browser', title: 'Virat Roop', kicker: 'विराट रूप · THE UNIVERSAL FORM', tagline: 'Krishna shows Arjuna his universal form. An 84-second film in one HTML file.', credit: 'Verses from the Bhagavad Gita, chapter 11. Jaini typeface by Ek Type (SIL OFL)',
    specs: [['LOOK', 'Shadow puppets built like jewellery: translucent enamel in raised gold wire, lit from behind by the sun'], ['FIGURES', 'Krishna, Arjuna, the chariot and four white horses, each a jointed figure with its own relief'], ['WORLD', 'A deep 3D plain between two armies, then a form the height of the sky'], ['SCORE', 'Every cut lands on a bar line, 80 bpm, synthesised in the browser'], ['STACK', 'three.js and custom shaders. No models, no images, no network requests']],
    media: ['/site/img/virat.webp'],
    links: [{ label: 'Watch the film', href: '/design/play/virat-roop/', mode: 'frame' }, { label: 'Source', href: 'https://github.com/TheLightingEmperor/Virat-Roop', mode: 'new' }],
  },
  'd-karasu': {
    zone: 'design', n: 'New', kind: 'Browser extension', status: 'Open source · beta', title: 'KarasuCam', kicker: '烏 · THE CROW', tagline: 'Snap your fingers on a video call and scatter into a flock of crows. Snap again and they fly back and become you.',
    specs: [['CUT-OUT', 'Finds you by comparing each frame with a photo of your empty room'], ['SNAP', 'Listens for a sudden, short, high burst and ignores speech, thumps and long noise'], ['FLOCK', 'Up to 700 crows, drawn feather by feather in three views with 16-frame wing beats'], ['PRIVACY', 'Runs entirely in your browser. Camera and microphone never leave your machine'], ['WORKS IN', 'Google Meet as a Chrome extension; other call apps through OBS']],
    links: [{ label: 'Try the demo', href: '/design/play/karasu/app/?demo=1', mode: 'frame' }, { label: 'Source', href: 'https://github.com/TheLightingEmperor/Karasu-effect', mode: 'new' }], note: 'In the demo: 1 captures the empty room, 2 vanishes. The idea of snapping to vanish comes from VanishCam by JOJIN JOHN; the code is written from scratch.',
  },
  'd-minna': {
    zone: 'design', n: 'New', kind: 'Web app · Game', status: 'Live · beta', title: 'Minna Line', kicker: 'みんなの せん', tagline: 'All of Japanese, from the first あ to JLPT N1, as a train line.',
    body: 'Every lesson is a station. You ride with Mochi, a black cat conductor, beat the yokai at each stop and collect its stamp. Reviews come back when you are about to forget, and the writing pad checks each stroke for shape, order and direction.',
    specs: [['CONTENT', '6,658 words, 2,204 kanji, 460 grammar points and 256 readings'], ['ART', 'Showa-era print, drawn entirely in code as SVG'], ['CLASSES', 'Teachers get a desk: join codes, homework, tests and lessons on Google Meet'], ['STACK', 'Plain JavaScript with no build step, and Supabase for accounts and sync']],
    media: ['/site/img/minna-app.webp'],
    links: [{ label: 'Ride the line', href: 'https://minna-line.netlify.app/', mode: 'new' }, { label: 'Source', href: 'https://github.com/TheLightingEmperor/Minna-Line', mode: 'new' }],
  },
  'd-kabe': {
    zone: 'design', n: 'New', kind: 'macOS app', status: 'Runs on my desktop', title: 'KABE', kicker: '壁 · THE WALL', tagline: 'A Mac desktop turned into one calm board of postage stamps.',
    body: 'The clock is a stamp with an exposed movement whose gears turn in true ratios. Tasks, notes, system load, the calendar and a kanji of the day are stamps too. It sits behind every window like a wallpaper, but you can click and type on it.',
    specs: [['CLOCK', 'Barrel, centre, third and fourth wheels, escapement and a swinging balance'], ['NOTEBOOK', 'A full-page notebook opens over the board from any app'], ['ENERGY', 'Designed to a budget of under 1% CPU; everything stops when it is covered'], ['STACK', 'Native SwiftUI, built with the command line tools alone']],
  },
  'd-scrambler': {
    zone: 'design', n: 'N° 01', kind: '3D', status: 'Interactive 3D', title: 'Wasteland Scrambler', tagline: 'A post-apocalyptic scrambler, engineered to actually work.', credit: 'Concept by @nora.pragmatik · re-styled',
    specs: [['STEER', '25° rake, 117 mm trail, ±35° lock with stop bolts'], ['SUSP', '120 mm travel front and rear, and nothing touches the tyres'], ['ENGINE', 'Air-cooled 50° V-twin, every cable and hose routed to a real part'], ['PAINT', 'Procedural wear: primer, bare metal, rust, grime, dust, drips'], ['CHECK', 'An automated sweep proves the rig never collides'], ['SHIP', 'GLB, FBX, USD and USDZ with baked PBR textures']],
    media: ['sc-hero', 'sc-sideright', 'sc-enginedetail', 'sc-gauges', 'sc-rearthreequarter', 'sc-cockpit'].map((m) => `/design/media/${m}.jpg`),
    links: [{ label: 'Open 3D viewer', href: '/design/viewer/scrambler/', mode: 'frame' }, { label: 'Source', href: 'https://github.com/TheLightingEmperor/Bike-3D-model', mode: 'new' }],
  },
  'd-gauntlet': { zone: 'design', n: 'N° 02', kind: '3D Print', status: '49 printable parts', title: 'Web-Shooter Gauntlet', body: 'An Arcane-style wearable built procedurally in Blender. It comes as 49 watertight, 3D-printable STLs with a working spring-piston and palm trigger. Every part is checked for interference across the whole firing animation, and the full rebuild takes 2.4 seconds.', tags: ['Blender · Python', 'Manifold booleans', 'Finger IK', 'STL + BOM'], media: ['/design/media/ws-01_hero.jpg', '/design/media/ws-02_thwip_fire.jpg', '/design/media/ws-04_shooter_detail.jpg', '/design/media/ws-06_exploded.jpg'], links: [{ label: 'Open 3D viewer', href: '/design/viewer/web-shooter/', mode: 'frame' }] },
  'd-flintlock': { zone: 'design', n: 'N° 03', kind: '3D', status: '40 parts · rigged', title: 'Flintlock, Dismantled', body: 'Rebuilt from a single photo of an antique holster pistol: 40 separate parts, walnut and engraving textures generated in code, and a rig that cocks the hammer, opens the frizzen, pulls the trigger and takes the whole thing apart. It rebuilds headless in about 3 seconds.', tags: ['Blender · Python', 'Drivers + rig', 'GLB / FBX / OBJ'], media: ['/design/media/fl-hero.jpg', '/design/media/fl-exploded.jpg', '/design/media/fl-lock_detail.jpg'], links: [{ label: 'Open 3D viewer', href: '/design/viewer/flintlock/', mode: 'frame' }] },
  'd-vanraj': {
    zone: 'design', n: 'N° 04', kind: '3D · Film', status: 'Plays in browser', title: 'Vanraj', kicker: 'वनराज · KING OF THE FOREST', tagline: 'A 72-second tiger film that plays from one HTML file.', credit: 'Tiger model “Tiger” by Blender Artist · CC BY 4.0',
    specs: [['STORY', 'A tiger swims a jungle lake at dawn, climbs a flooded ghat, roars and looks into the lens'], ['WORLD', 'Sky, water, trees, red-stone pavilion, diyas and marigolds, all generated in code at load'], ['TIGER', 'Rigged model with paws fitted to the ground, plus a swim, a shake and the last look'], ['SCORE', 'Tanpura, bansuri, tabla and the roar, synthesised live in the browser'], ['STACK', 'three.js and custom GLSL, every frame a pure function of time']],
    media: ['vr-face', 'vr-dawn', 'vr-diyas', 'vr-climb', 'vr-court', 'vr-shake', 'vr-pavilion', 'vr-wide'].map((m) => `/design/media/${m}.jpg`),
    links: [{ label: 'Watch the film', href: '/design/play/vanraj/', mode: 'frame' }, { label: 'Source', href: 'https://github.com/TheLightingEmperor/Vanraj', mode: 'new' }],
  },
  'd-dakiya': {
    zone: 'design', n: 'N° 05', kind: 'Game', status: 'Playable', title: 'Dakiya', kicker: 'डाकिया · THE POSTMAN', tagline: 'A very small round town. Five letters to deliver.',
    specs: [['WORLD', 'One small round town you can walk all the way around: bazaar, station, fishing village, hilltop temple'], ['STORY', 'Five tales of three deliveries each, one last letter, and tea under the banyan at dusk'], ['PEOPLE', '36 townsfolk with their own errands and small talk, plus eight kittens to find'], ['LOOK', 'Ink lines, flat colour and painted clouds, from a renderer written for the game'], ['RIDES', 'A train that circles the town, outfits, gestures and temple bells'], ['STACK', 'three.js. The town, the people and the sound are generated as the page loads; the Shiva statue and the leaning temple are AI-made models']],
    media: ['planet', 'bazaar', 'post-office', 'shiva', 'chai', 'jetty', 'dusk'].map((m) => `/design/media/dk-${m}.jpg`),
    links: [{ label: 'Play in browser', href: 'https://dakiya-game.netlify.app/', mode: 'frame' }], note: 'W A S D walk · drag to look · Shift run · Space jump · E talk and deliver · touch controls on phones',
  },
  'd-island': { zone: 'design', n: 'Client', kind: 'Website', status: 'Live · client', title: 'On Island Hosting', body: 'The website for a boutique co-host of luxury vacation homes in Kailua-Kona, Hawaii: a film-led home page, a blog, and a sign-in gated guide to new local rental law.', media: ['/site/img/onisland.webp'], links: [{ label: 'Visit', href: 'https://onislandhosting.com/', mode: 'new' }] },
  'd-mjc': { zone: 'design', n: 'N° 06', kind: 'UI · Marketplace', status: 'Live', title: 'MidjourneyCodes', body: 'A subscription platform for curated Midjourney style-reference codes. It gives creators a consistent visual language, fast.', links: [{ label: 'Launch', href: 'https://midjourneycodes.com/', mode: 'new' }] },
  'd-star': { zone: 'design', n: 'N° 07', kind: 'UI · Front end', status: 'Live', title: 'Star Sight', body: 'The front end of a demo platform built around meaningful content: a first look at surfacing signal over noise.', links: [{ label: 'Launch', href: 'https://star-sight.netlify.app/', mode: 'new' }] },
  'd-clone': { zone: 'design', n: 'N° 08', kind: 'UI · Booking flow', status: 'Live', title: 'Book Your AI Clone', body: "The intake and booking front end for a service that turns a person's likeness into a working AI agent.", links: [{ label: 'Launch', href: 'https://your-ai-clone.netlify.app/', mode: 'new' }] },
};

export const CONTACT = {
  email: 'hmu@karankothari.com',
  links: [['hmu@karankothari.com', 'Email', 'mailto:hmu@karankothari.com'], ['Book a call', 'Calendly', 'https://calendly.com/karan-kathori'], ['Karan Kothari', 'LinkedIn', 'https://www.linkedin.com/in/karan-kothari-06423a183/'], ['@sorosoro_sunflower', 'Instagram', 'https://www.instagram.com/sorosoro_sunflower/'], ['@KaranKo66645113', 'X', 'https://x.com/KaranKo66645113']],
};

export const byZone = (z) => Object.entries(ITEMS).filter(([, v]) => v.zone === z).map(([id, v]) => ({ id, ...v }));
