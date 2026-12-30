// All portfolio text lives here. Edit this file to update the site.
// Taken from the classic site (classic.html and its subpages).

const IMG = 'assets/projects/';
const CERT = 'internship%20completion%20certificates/';

export const PROFILE = {
  name: 'Dhanuja K S E',
  title: 'Computer Science Engineer · AI × Cybersecurity',
  email: 'dhanujakse@gmail.com',
  phone: '+91 89397 22569',
  phoneHref: '+918939722569',
  linkedin: 'https://linkedin.com/in/dhanuja-kse/',
  github: 'https://github.com/dhanujakse',
  resume: 'Dhanuja-KSE-Resume.pdf',
};

export const CONTENT = {
  nest: {
    kicker: 'The Elder Tree',
    title: PROFILE.name,
    subtitle: PROFILE.title,
    image: 'assets/about-dhanuja.jpg',
    paragraphs: [
      'I build it. I break it. I secure it.',
      "I'm a final-year B.E. Computer Science and Engineering student, pursuing Honours with a specialization in Cybersecurity, graduating in June 2027. I work at the intersection of Artificial Intelligence and Cybersecurity, turning ideas into practical solutions that solve real-world problems.",
      "My approach goes beyond simply writing code. I enjoy understanding how systems work, finding where they fail, exploring how attackers could exploit them, and building solutions that make them stronger. From developing Voice AI applications to building intelligent automation systems and securing cloud-based applications, I'm driven by the process of creating technology that makes a difference.",
      "I'm also someone who believes in building beyond the classroom.",
      'I founded DashRudhra, an initiative focused on automating everyday workflows for small-scale businesses. I also founded the AI × Cybersecurity Community, bringing students together through technical events, knowledge-sharing sessions, and hands-on learning in AI and Data Structures & Algorithms.',
      "On campus, I've served as President of both Cyber Nexus and the Science Club, led student coordination as the Cultural Head for Zura 2025, anchored college events for 2 years as the constant MC of our pioneer first batch, and actively taken up responsibilities that bring people together. My journey of leadership started much earlier, from speaking on stage and leading prayer sessions during my school days to taking initiative and leading teams in college.",
      "Beyond technology and leadership, I have earned multiple medals in public speaking and extracurricular competitions. I'm equally passionate about sports, competing in 100m, 200m and 400m sprints, relays, and long jump.",
      "Whether I'm developing a Voice AI system, exploring cloud security, solving a technical challenge, speaking on stage, or leading a team, I bring the same mindset: think boldly, build fearlessly, secure responsibly, and lead by example.",
    ],
    quote: 'I know how to build. I know how to secure. And I know how hackers think.',
    stats: [
      { value: '5', label: 'Internships' },
      { value: '6', label: 'Major Projects' },
      { value: '8.64', label: 'CGPA' },
      { value: '10+', label: 'Awards & Certs' },
    ],
  },

  education: {
    kicker: 'Temple of Learning',
    title: 'Education',
    institution: 'SRM Madurai College for Engineering and Technology',
    degree: 'B.E. Computer Science & Engineering',
    honours: 'Honours · Specialization in Cybersecurity',
    graduation: 'June 2027',
    cgpa: '8.64',
    coursework: [
      'Data Structures & Algorithms',
      'Artificial Intelligence',
      'Machine Learning',
      'Cryptography & Cyber Security',
      'Network Security',
      'Ethical Hacking',
      'Digital & Mobile Forensics',
      'Cyber Forensics',
      'Cloud Computing & Security',
      'Engineering Secure Software Systems',
      'DBMS & Security',
      'Operating Systems & Security',
      'Computer Networks',
      'Embedded Systems & IoT',
    ],
  },

  skills: {
    kicker: 'The Rune Stones',
    title: 'Skills',
    groups: [
      { name: 'Programming & Core', icon: 'code', items: ['Python', 'Java', 'C', 'JavaScript', 'SQL', 'Go', 'HTML', 'CSS', 'PHP'] },
      { name: 'Frameworks & APIs', icon: 'layers', items: ['React', 'FastAPI', 'Flask', 'Flutter', 'Tailwind CSS', 'REST APIs'] },
      { name: 'AI / ML & Domains', icon: 'chip', items: ['PyTorch', 'TensorFlow', 'Keras', 'Scikit-learn', 'OpenCV', 'YOLOv8', 'NLP',
        'LLMs (Gemini / OpenAI API)', 'RAG', 'Prompt Engineering', 'LangChain', 'FAISS', 'Computer Vision', 'Object Detection',
        'IoT Systems', 'AI Automation', 'MLOps (Basics)', 'Blockchain (ICP)'] },
      { name: 'Cloud, Tools & Security', icon: 'cloud', items: ['AWS Amplify', 'AWS Lambda', 'API Gateway', 'AWS S3', 'AWS RDS',
        'DynamoDB', 'Step Functions', 'Secrets Manager', 'CloudWatch', 'AWS SAM',
        'GCP Compute Engine', 'GCP IAM', 'Cloud Storage', 'Speech-to-Text API', 'Translation API', 'Azure Foundry',
        'Docker', 'Git & GitHub', 'GitHub Actions (CI/CD)', 'n8n', 'Firebase', 'PostgreSQL', 'MySQL', 'Linux', 'Wireshark'] },
    ],
  },

  experience: {
    kicker: 'The Five Shrines',
    title: 'Experience',
    items: [
      {
        role: 'Machine Learning Intern', company: 'Pratinik Infotech', dates: 'Jul 2025 – Sep 2025', status: 'Completed',
        summary: 'Built credit card fraud detection models (>90% precision and recall) and an NLP-based customer support chatbot.',
        highlights: [
          'Trained Logistic Regression, Random Forest, XGBoost, and a neural network on heavily imbalanced data using SMOTE, with ensembles exceeding 90% precision and recall.',
          'Built a classical NLP support chatbot using TF-IDF features with Naive Bayes, SVM, and Logistic Regression classifiers.',
        ],
        tech: ['Python', 'Scikit-learn', 'XGBoost', 'SMOTE', 'NLP', 'TF-IDF'],
        details: 'experience/pratinik.html', certificate: CERT + 'pratinik%20infotech.jpeg',
      },
      {
        role: 'AI & Data Analytics Intern', company: 'Edunet Foundation · Shell India Markets', dates: 'Aug 2025 – Sep 2025', status: 'Completed',
        summary: 'Built a machine learning classifier to detect avoidable after-hours energy waste in hospital HVAC and lighting systems.',
        highlights: [
          'Flagged approximately 19% of non-critical HVAC and lighting usage as avoidable waste.',
          'Designed the classifier carefully to leave all safety-critical hospital systems untouched.',
        ],
        tech: ['Python', 'Machine Learning', 'Data Analytics', 'Scikit-learn'],
        details: 'experience/edunet.html', certificate: CERT + 'edunet.jpeg',
      },
      {
        role: 'R&D Intern', company: 'Pi Bi Technologies', dates: 'Dec 2025 – Jan 2026', status: 'Completed',
        summary: 'Designed and pitched a five-layer Vision AI architecture for factory asset monitoring along with its go-to-market plan.',
        highlights: [
          'Architected the pipeline from raw camera feeds (YOLOv8, OCR) through failure prediction (LSTM, XGBoost) to a conversational GenAI interface.',
          'Contributed the go-to-market strategy alongside the technical system architecture.',
        ],
        tech: ['YOLOv8', 'OCR', 'LSTM', 'XGBoost', 'Generative AI'],
        details: 'experience/pibi.html', certificate: CERT + 'pibi.pdf',
      },
      {
        role: 'Frontend Technologies Intern', company: 'Adroit Technologies Innovative Solutions', dates: 'Mar 2026 – Apr 2026', status: 'Completed',
        summary: 'Built responsive web interfaces and IBM Cognos Analytics dashboards for data-driven decisions.',
        highlights: [
          'KPI dashboards with filters and drill-downs on SQL data.',
          'React + Tailwind dashboards with accessibility (WCAG) in mind.',
        ],
        tech: ['React', 'JavaScript', 'IBM Cognos', 'Tailwind CSS', 'SQL'],
        details: 'experience/adroit.html', certificate: CERT + 'ibm-adroIT%20tech.pdf',
      },
      {
        role: 'AI Developer Intern', company: 'Dotcom Infoway Pvt. Ltd.', dates: 'Jun 2026 – Sep 2026', status: 'Completed',
        summary: 'Built an AI-powered recruitment platform that automates resume intake, screening, ranking, and interview scheduling.',
        highlights: [
          'Automated email monitoring, resume parsing, and candidate ranking with an AI ATS engine (OpenAI embeddings + FAISS vector search), processing 1,000+ emails.',
          'Integrated interview scheduling via the Google Calendar API and built an HR dashboard for candidate review.',
        ],
        tech: ['React', 'FastAPI', 'PostgreSQL', 'OpenAI', 'FAISS', 'AWS', 'Docker'],
        details: 'experience/dotcom.html', certificate: null,
      },
    ],
  },

  projects: {
    kicker: 'The Ancient Forge',
    title: 'Projects',
    items: [
      {
        name: 'Sarvagyan', tag: 'Voice AI · Full-Stack', note: 'Featured · 10 Indian languages · 2nd Prize (₹10,000), Pi Bi AI Awards 2026',
        summary: 'Android voice communication application enabling conversations across 10 Indian languages using speech recognition, translation, and speech synthesis with a FastAPI backend for translated audio and live subtitles.',
        metrics: ['10 Indian languages supported', 'WebRTC real-time audio streaming', 'STT + Translation + TTS pipeline with live subtitles'],
        tech: ['Kotlin', 'Jetpack Compose', 'Python', 'FastAPI', 'WebRTC', 'STT', 'TTS'],
        images: [IMG + 'sarvagyan-logo.jpg'],
        links: [
          { label: 'Live site', url: 'https://gnani-ai-internship-challenge.vercel.app/' },
          { label: 'YouTube Demo', url: 'https://youtu.be/nSLd2FAb2qs' },
          { label: 'GitHub', url: 'https://github.com/dhanujakse/gnani-ai-internship-challenge' },
        ],
      },
      {
        name: 'JanVaani', tag: 'AI · Web', note: 'GDG Cloud Madurai Hackathon',
        summary: 'Multilingual civic reporting PWA where citizens submit issues by text, voice, or photo. Gemini AI handles duplicate detection, severity scoring, and priority ranking.',
        metrics: ['Text, voice & image input', 'Gemini AI duplicate detection & triage', 'Real-time Firebase status tracking'],
        tech: ['React', 'TypeScript', 'Firebase', 'Gemini AI'],
        images: [IMG + 'janvaani-app.jpg'],
        links: [
          { label: 'Live site', url: 'https://janvaani-bay.vercel.app/' },
          { label: 'Details', url: 'projects/janvaani.html' },
        ],
      },
      {
        name: 'AI-Based Water Contamination Detection', tag: 'AI · Computer Vision · IoT', note: '95% reported accuracy',
        summary: 'Trained and optimized a YOLOv8 computer vision model via gradient-based nonlinear optimization, integrated with an ESP32 system for real-time water contamination alerts and live public demos.',
        metrics: ['95% reported accuracy', 'Real-time YOLOv8 + OpenCV inference', 'ESP32 automated alert actuation'],
        tech: ['Python', 'YOLOv8', 'OpenCV', 'ESP32'],
        images: [IMG + 'water-contamination-demo.jpg', IMG + 'ai_contamination_detection-1.jpeg'],
        links: [
          { label: 'GitHub', url: 'https://github.com/dhanujakse/ai-powered-bio-contamination-detection-platform-in-water-tanks' },
          { label: 'Details', url: 'projects/contamination_detection.html' },
        ],
      },
      {
        name: 'Hall Harmony Planner', tag: 'Web · Systems', note: 'Built for SRM MCET',
        summary: 'Multi-tier examination management application for SRM MCET, automating exam hall allocation, student seating distribution, and invigilation duty scheduling with exportable exam packages.',
        metrics: ['Bulk session seating generation', 'Automated invigilation scheduling', 'FINAL/DRAFT review & exam exports'],
        tech: ['React', 'JavaScript', 'TypeScript', 'Relational Database'],
        images: [IMG + 'hall-harmony-seating.jpg', IMG + 'hall-harmony-admin.jpg'],
        links: [
          { label: 'GitHub', url: 'https://github.com/mackshema/SRM_hallplaner' },
          { label: 'Details', url: 'projects/hall_harmony.html' },
        ],
      },
      {
        name: 'Shuddhikaar', tag: 'IoT · AI', note: 'Niral Thiruvizha Top 250 · ₹15,000 prize',
        summary: 'AI-powered IoT solution for automated public toilet monitoring developed under Niral Thiruvizha across Tamil Nadu. Selected among the Top 250 teams and awarded ₹15,000 prize money.',
        metrics: ['PIR, MQ gas, load cell & SOS sensors on ESP32', 'Two-channel relay ventilation, audio & LCD readouts', 'Live monitoring & alert web companion'],
        tech: ['ESP32', 'IoT', 'C', 'AI'],
        images: [IMG + 'shuddhikaar-architecture.jpg', IMG + 'shuddhikaar-hardware.jpg'],
        links: [
          { label: 'Live site', url: 'https://shuddhikaar-web.vercel.app/' },
          { label: 'Details', url: 'projects/shuddhikaar.html' },
        ],
      },
      {
        name: 'VivahSthan', tag: 'Cloud · Optimization · Full-Stack', note: 'Serverless AWS & OR-Tools wedding seating platform',
        summary: 'Full-stack wedding seating planner that models hall layouts, family groups, accessibility needs, and keep-apart constraints with Google OR-Tools inside a serverless AWS workflow. Includes role-based access (organizer, couple, guest), HMAC-signed invite links, strict Excel/CSV validation, duplicate detection, and a multilingual assistant.',
        metrics: ['OR-Tools constraint solver via AWS Step Functions (Check → Solve → Finish → Explain)', 'Serverless AWS: Amplify, API Gateway, Lambda, DynamoDB, S3, Secrets Manager, CloudWatch & SAM', 'Role-based access, signed QR/invite links, account lockout & transactional publishing'],
        tech: ['React', 'FastAPI', 'Python', 'OR-Tools', 'AWS Amplify', 'AWS Lambda', 'DynamoDB', 'Step Functions', 'S3', 'AWS SAM'],
        images: [IMG + 'vivahsthan-hero.jpg'],
        links: [{ label: 'Live site', url: 'https://main.d1ni8jtv6lq283.amplifyapp.com' }],
      },
    ],
  },

  research: {
    kicker: 'The Star Observatory',
    title: 'Research',
    paper: 'CIFNet-Pest: A Hybrid Convolution, Involution, and Fourier Network for Adaptive Spatial and Global Feature Learning in Plant Pest Classification',
    status: 'Manuscript submitted · under review',
    authors: 'T. Saranya, G. Selva Jeba, K. S. E. Dhanuja, T. Siva Sanjay Muthu',
    abstract: 'A hybrid network that extracts local patterns with VGG16, refines position-dependent responses with involution kernels, and models global context with Fourier mixing (FNet), at only 10.07 million parameters, light enough for edge devices.',
    methods: [
      'Local pattern extraction with lightweight convolution layers',
      'Involution kernels for varied pest positions and shapes',
      'Fourier mixing (FNet) in place of costly self-attention',
    ],
    results: [
      { label: 'Jute pests', value: '95.99%' },
      { label: 'Tomato pests', value: '94.48%' },
      { label: 'Xie dataset', value: '91.00%' },
      { label: 'Parameters', value: '10.07M' },
    ],
  },

  leadership: {
    kicker: 'The Watchtower',
    title: 'Leadership',
    items: [
      { role: 'Founder & CEO', org: 'DashRudhra · AI & Automation for Small Businesses', dates: 'Present · 1 Active Client',
        text: 'Founded DashRudhra to build practical AI and automation solutions mainly for small-scale businesses, simplifying everyday workflows, intake, documents, and follow-ups. Currently serving 1 active client.',
        highlights: [
          'Business process and customer communication automation',
          'AI-powered enquiry summarization, classification, and staff-review workflows',
          'Order management systems, internal portals, and access-controlled security',
        ],
        images: ['assets/leadership/dashrudhra-founder.jpg'],
        link: { label: 'Visit DashRudhra Website', url: 'https://dashrudra-website-neon.vercel.app/' } },
      { role: 'Founder', org: 'AI × Cybersecurity Community', dates: 'Present',
        text: 'Founded and leads a student technical community bringing learners together through events, peer-led lab sessions, a 1-month online cohort, and live workshops in AI, Data Structures & Algorithms, RAG architectures, deployment, and cybersecurity.',
        highlights: [
          'Organized Deployathon, a hands-on event teaching students to deploy websites live in real time',
          'Ran a 1-month online cohort with alternating sessions on emerging AI concepts and DSA',
          'Conducted in-person lab sessions and hands-on sessions on AI and DSA',
          'Delivered live workshops on RAG Architecture (Retrieval & Generation pipelines)',
          'Hosted the community platform at CyberBase for student builders',
        ],
        images: ['assets/leadership/ai-cyber-lab-session.jpg', 'assets/leadership/ai-cyber-rag-workshop.jpg'],
        link: { label: 'Visit AI × Cyber Community', url: 'https://cyberbase-nine.vercel.app/' } },
      { role: 'President', org: 'Cyber Nexus · Cybersecurity Association, SRM MCET', dates: 'Sep 2024 – Sep 2025',
        text: 'Helped found the campus cybersecurity association at SRM MCET (designed its name and logo), led student teamwork to run events together, and conducted overview sessions on cybersecurity.',
        highlights: [
          'Helped found Cyber Nexus and designed its name and logo',
          'Organized 10+ technical events, workshops, and security challenges by empowering student teams to execute them together',
          'Conducted introductory overview sessions on cybersecurity fundamentals',
        ] },
      { role: 'President', org: 'Science Club · SRM MCET', dates: 'SRM MCET',
        text: 'Served as President of the college Science Club, encouraging first-year students to join and fostering teamwork and innovation in science.',
        highlights: [
          'Encouraged first-year students to actively join and participate in the club',
          'Promoted teamwork and innovation in science through collaborative activities',
        ] },
      { role: 'Cultural Head', org: 'Zura 2025 · SRM MCET', dates: '2025',
        text: 'Served as one of the major organizing leads and Cultural Head for Zura 2025, overseeing student coordination and cultural operations across the campus fest.',
        images: ['assets/leadership/zura-2025-cultural-head.jpg'] },
      { role: 'Master of Ceremonies (MC)', org: 'SRM MCET · First Batch', dates: '2 Years · All Events',
        text: 'As part of the college\'s pioneer first batch, served as the constant MC for all college events over 2 years, anchoring technical, cultural, and campus-wide programs on stage.',
        images: ['assets/leadership/college-mc.jpg'] },
    ],
  },

  achievements: {
    kicker: 'The Relic Vault',
    title: 'Achievements',
    images: ['assets/medals.jpg'],
    awards: [
      { rank: '2nd Prize', tier: 'silver', event: 'Pi Bi Open Intelligence · Student AI Project Awards 2026', text: 'Sarvagyan (Top 10) · ₹10,000 cash prize · Pi Bi Technologies, Madurai AI Community & StartupTN' },
      { rank: 'Top 250 Finalist', tier: 'gold', event: 'Niral Thiruvizha (Shuddhikaar)', text: 'Tamil Nadu State Innovation Program · ₹15,000 prize money' },
      { rank: 'National Qualifier', tier: 'gold', event: 'WHCL 2025', text: 'ICP Blockchain Developer track' },
      { rank: '1st Place', tier: 'gold', event: 'Cyberlinks', text: 'SRM MCET cybersecurity competition' },
      { rank: '1st Place', tier: 'gold', event: 'Engineering Day Contest', text: 'SRM MCET campus-wide tech competition' },
      { rank: '1st Place', tier: 'gold', event: 'Mini Project Expo', text: 'SRM MCET technical systems expo' },
      { rank: '2nd Place', tier: 'silver', event: 'Ideathon', text: 'PSG College of Technology' },
      { rank: '2nd Place', tier: 'silver', event: 'HackHive 2.0', text: 'SRM MCET hackathon' },
      { rank: '3rd Place', tier: 'bronze', event: 'Research Paper Presentation', text: 'NIT Trichy' },
      { rank: 'Pre-Finalist', tier: 'bronze', event: 'BNY Code Divas', text: 'Competitive programming track' },
      { rank: 'Multiple Medals', tier: 'gold', event: 'Public Speaking & Extracurriculars', text: 'School & college stage speaking and extracurricular competitions' },
      { rank: 'Athletics & Track', tier: 'gold', event: 'Sports & Marathon Medals', text: '100m, 200m, 400m sprints, relays, long jump & Madurai Marathon 2024' },
    ],
    certifications: [
      { name: 'Develop an Agent with Integrated Tools', issuer: 'Microsoft Applied Skills · ID: 95422190D8BBDC02', url: 'assets/certificates/microsoft-agent-skills.png' },
      { name: 'Introduction to Large Language Models (LLMs)', issuer: 'NPTEL · IIT Madras · Elite (65%)', url: 'assets/certificates/nptel-intro-llms.jpg' },
      { name: 'Blockchain and its Applications', issuer: 'NPTEL · IIT Kharagpur · Elite (72%)', url: 'assets/certificates/nptel-blockchain.pdf' },
      { name: 'Fundamentals of Google Cloud Program', issuer: 'Google Cloud & GeeksforGeeks · 5 Skill Badges', url: 'assets/certificates/google-cloud-program.png' },
      { name: 'Cybersecurity Analyst Job Simulation (IAM)', issuer: 'Tata & Forage', url: 'assets/certificates/tata-cybersecurity-iam.pdf' },
      { name: 'Software Engineer Intern', issuer: 'HackerRank', url: 'assets/certificates/hackerrank-swe-intern.png' },
      { name: 'Go (Basic)', issuer: 'HackerRank', url: 'assets/certificates/hackerrank-go-basic.pdf' },
      { name: 'Introduction to Cognos Analytics', issuer: 'IBM Career Education Program · DA0104EN', url: 'assets/certificates/ibm-cognos-analytics.pdf' },
      { name: 'AI Skills Passport', issuer: 'EY & Microsoft', url: 'assets/certificates/ai-skills-passport.pdf' },
    ],
  },

  contact: {
    kicker: 'The Messenger Shrine',
    title: 'Send a Message',
    text: 'Open to on-site AI and Cybersecurity roles (Voice AI, AI Security, Forward Deployed Engineering, and Cloud) across Bangalore, Chennai, and Pune. Also open to internships, small-business automation collaborations (DashRudhra), and research.',
  },
};
