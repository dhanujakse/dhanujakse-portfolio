// All portfolio text lives here. Edit this file to update the site.
// Taken from the classic site (classic.html and its subpages).

const IMG = 'project%20images/';
const CERT = 'internship%20completion%20certificates/';

export const PROFILE = {
  name: 'Dhanuja K S E',
  title: 'Computer Science Engineer · AI × Cybersecurity',
  email: 'dhanujakse@gmail.com',
  linkedin: 'https://linkedin.com/in/dhanuja-kse/',
  github: 'https://github.com/dhanujakse',
  resume: 'Dhanuja-KSE-Resume.pdf',
};

export const CONTENT = {
  nest: {
    kicker: 'The Elder Tree',
    title: PROFILE.name,
    subtitle: PROFILE.title,
    paragraphs: [
      'B.E. Computer Science and Engineering student at SRM Madurai College for Engineering and Technology, pursuing an Honours degree with a Specialization in Cybersecurity (graduating June 2027).',
      'I design scalable software at the intersection of machine learning and threat resilience.',
      'President of the Cyber Nexus association, founder of the AI × Cybersecurity Community, and lead consultant at DashRudhra, a software consultancy building automated solutions for businesses and schools.',
    ],
    quote: 'Focused on building intelligent software systems that are both threat-aware and highly performant.',
    stats: [
      { value: '5', label: 'Internships' },
      { value: '4', label: 'Major Projects' },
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
    coursework: ['Data Structures', 'Artificial Intelligence', 'Machine Learning', 'Deep Learning', 'Web Security',
      'Cryptography', 'DBMS', 'Blockchain', 'Cybersecurity', 'Software Testing & Automation', 'Virtualization'],
  },

  skills: {
    kicker: 'The Rune Stones',
    title: 'Skills',
    groups: [
      { name: 'Programming & Core', rune: 'ᚠ', items: ['Python', 'Java', 'C', 'JavaScript', 'SQL', 'HTML', 'CSS', 'PHP'] },
      { name: 'Frameworks & Libraries', rune: 'ᚱ', items: ['React', 'Flutter', 'FastAPI', 'Flask', 'Tailwind CSS'] },
      { name: 'AI / ML & Domains', rune: 'ᛉ', items: ['PyTorch', 'TensorFlow', 'Scikit-learn', 'Keras', 'OpenCV', 'YOLOv8', 'NLP',
        'LLMs (Gemini / OpenAI API)', 'RAG', 'Computer Vision', 'IoT Systems', 'AI Automation'] },
      { name: 'Tools & Cloud', rune: 'ᛟ', items: ['Git & GitHub', 'AWS', 'GitHub Actions (CI/CD)', 'Docker', 'Firebase', 'Linux',
        'MySQL', 'PostgreSQL', 'Wireshark', 'REST APIs', 'Blockchain (ICP)'] },
    ],
  },

  experience: {
    kicker: 'The Five Shrines',
    title: 'Experience',
    items: [
      {
        role: 'Machine Learning Intern', company: 'Pratinik Infotech', dates: 'Jul 2025 – Sep 2025', status: 'Completed',
        summary: 'Built classification and NLP solutions: credit card fraud detection and customer support automation.',
        highlights: [
          'Credit card fraud classifier with supervised ensembles on heavily imbalanced data.',
          'NLP query classifier routing customer requests to the right support channel.',
        ],
        tech: ['Python', 'Scikit-learn', 'Pandas', 'NumPy', 'NLP'],
        details: 'experience/pratinik.html', certificate: CERT + 'pratinik%20infotech.jpeg',
      },
      {
        role: 'AI & Data Analytics Intern', company: 'Edunet Foundation · Shell India', dates: 'Aug 2025 – Sep 2025', status: 'Completed',
        summary: 'Built ML systems to detect energy waste in healthcare facilities: 99.95% accuracy with Random Forest.',
        highlights: [
          'Compared Random Forest, SVM and Logistic Regression on electricity, heating and cooling logs.',
          'Reported sustainability and carbon indicators for facility audits.',
        ],
        tech: ['Random Forest', 'SVM', 'Python', 'Pandas', 'Scikit-learn'],
        details: 'experience/edunet.html', certificate: CERT + 'edunet.jpeg',
      },
      {
        role: 'Research & Development Intern', company: 'Pi Bi Technologies', dates: 'Dec 2025 – Jan 2026', status: 'Completed',
        summary: 'Researched Agentic AI, industrial CMMS automation, computer-vision quality control and AI security guardrails.',
        highlights: [
          'LLM agents that read machinery logs and raise CMMS maintenance work orders.',
          'CNN-based visual inspection prototypes; defenses against prompt injection and data leakage.',
        ],
        tech: ['Agentic AI', 'Computer Vision', 'IoT Gateways', 'AI Guardrails', 'Python'],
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
        role: 'AI Developer Intern', company: 'Dotcom Infoway', dates: 'Jun 2026 – Present', status: 'In progress',
        summary: 'Designing and integrating production-grade AI workflows and LLM agents into enterprise software.',
        highlights: [
          'Modular LLM reasoning workflows that automate data parsing and decisions.',
          'REST microservices bridging client portals and backend AI systems.',
        ],
        tech: ['Python', 'LLMs', 'LangChain', 'FastAPI', 'REST APIs'],
        details: 'experience/dotcom.html', certificate: null,
      },
    ],
  },

  projects: {
    kicker: 'The Ancient Forge',
    title: 'Projects',
    items: [
      {
        name: 'Shuddhikaar', tag: 'IoT · AI', note: 'Niral Thiruvizha · Top 500 government-funded innovation',
        summary: 'AI-powered IoT network that automates public sanitation monitoring: air quality, water level and occupancy, with live alerts to maintenance staff.',
        metrics: ['MQ-135, ultrasonic & PIR sensors on ESP32', 'Kalman-filtered alerts', 'District-wide dashboard'],
        tech: ['React', 'ESP32', 'Chart.js', 'MQTT'],
        images: [IMG + 'shuddhikaar-1.jpeg', IMG + 'shuddhikaar-2.jpeg'],
        links: [{ label: 'Live site', url: 'https://shuddhikaar-web.vercel.app/' }, { label: 'Details', url: 'projects/shuddhikaar.html' }],
      },
      {
        name: 'AI Contamination Detection', tag: 'AI · Computer Vision · IoT', note: 'Water tank inspection network',
        summary: 'ESP32-CAM nodes inside water tanks feed a custom YOLOv8 model that detects algae, debris and contamination in real time and sends alerts.',
        metrics: ['95.2% mAP50', '~45 ms inference on CPU', 'Email alerts with images'],
        tech: ['YOLOv8', 'OpenCV', 'ESP32-CAM', 'Raspberry Pi'],
        images: [IMG + 'ai_contamination_detection-1.jpeg', IMG + 'ai_contamination_detection-2.jpeg'],
        links: [{ label: 'GitHub', url: 'https://github.com/dhanujakse/ai-powered-bio-contamination-detection-platform-in-water-tanks' }, { label: 'Details', url: 'projects/contamination_detection.html' }],
      },
      {
        name: 'Hall Harmony Planner', tag: 'Web · Algorithms', note: 'Used on campus',
        summary: 'Exam operations platform that allocates halls, seating and invigilation duties automatically, with printable seating posters.',
        metrics: ['Planning: 3 days → 5 minutes', '0% seat conflicts', 'CSV in, PDF out'],
        tech: ['React', 'TypeScript', 'Optimization'],
        images: [IMG + 'hall_harmony-1.jpeg', IMG + 'hall_harmony-2.jpeg'],
        links: [{ label: 'GitHub', url: 'https://github.com/dhanujakse/SRM_hallplaner' }, { label: 'Details', url: 'projects/hall_harmony.html' }],
      },
      {
        name: 'JanVaani', tag: 'AI · Web', note: 'GDG Cloud Madurai Hackathon',
        summary: 'Multilingual PWA where citizens report civic issues by text, voice or photo. A Gemini-powered dashboard detects duplicates, scores severity and ranks priority.',
        metrics: ['Text, voice & image input', 'AI duplicate detection', 'Live Firebase dashboard'],
        tech: ['React', 'TypeScript', 'Firebase', 'Gemini AI'],
        images: [],
        links: [{ label: 'Details', url: 'projects/janvaani.html' }],
      },
      {
        name: 'Credit Card Fraud Detection', tag: 'Machine Learning', note: 'Pratinik Infotech internship',
        summary: 'Fraud classifier for heavily imbalanced transactions using SMOTE + Tomek Links, Random Forest and XGBoost.',
        metrics: ['PR-AUC 94.2%', 'Fraud recall 91.5%', 'Fraud precision 89.0%'],
        tech: ['Python', 'Scikit-learn', 'XGBoost', 'SMOTE'],
        images: [],
        links: [{ label: 'GitHub', url: 'https://github.com/dhanujakse/Credit-Card-Fraud-Detection' }, { label: 'Details', url: 'projects/credit_card_fraud.html' }],
      },
      {
        name: 'Healthcare Energy Waste Detection', tag: 'Machine Learning', note: 'Edunet Foundation · Shell internship',
        summary: 'Predictive analyzer flagging HVAC and lighting waste in clinics from sensor and occupancy logs.',
        metrics: ['Random Forest 99.95%', 'SVM 96.12%', 'Logistic Regression 92.40%'],
        tech: ['Python', 'Scikit-learn', 'Pandas', 'PCA'],
        images: [],
        links: [{ label: 'GitHub', url: 'https://github.com/dhanujakse/Intelligent-Detection-and-Elimination-of-Energy-Waste-in-Healthcare-Facilities' }, { label: 'Details', url: 'projects/energy_waste.html' }],
      },
      {
        name: 'NLP for Customer Support', tag: 'NLP', note: 'Pratinik Infotech internship',
        summary: 'Routes customer tickets by intent using NLTK preprocessing, TF-IDF and cosine similarity behind a Flask API.',
        metrics: ['Lemmatization + TF-IDF', 'Fuzzy matching for unknown terms', 'Flask microservice'],
        tech: ['Python', 'NLTK', 'Flask', 'TF-IDF'],
        images: [],
        links: [{ label: 'GitHub', url: 'https://github.com/dhanujakse/NLP-for-customer-support' }, { label: 'Details', url: 'projects/nlp_customer_support.html' }],
      },
      {
        name: 'DashRudhra Website', tag: 'Web', note: 'Own consultancy',
        summary: 'Fast, hand-crafted website and service portal for the DashRudhra software consultancy.',
        metrics: ['Zero layout shift', 'Project estimation portal', 'Hand-written CSS'],
        tech: ['HTML', 'CSS', 'JavaScript'],
        images: [],
        links: [{ label: 'Live site', url: 'https://dashrudra-website-neon.vercel.app/' }, { label: 'Details', url: 'projects/dashrudra.html' }],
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
    link: 'research.html',
  },

  leadership: {
    kicker: 'The Watchtower',
    title: 'Leadership',
    items: [
      { role: 'President', org: 'Cyber Nexus · Cybersecurity Association, SRM MCET', dates: 'Sep 2024 – Sep 2025',
        text: 'Led the association and ran cybersecurity events and seminars for students.' },
      { role: 'Founder & Lead Consultant', org: 'DashRudhra Consultancy', dates: 'Present',
        text: 'Runs a software consultancy delivering custom web development, automation and security solutions for schools, colleges and small businesses.',
        link: { label: 'Website', url: 'https://dashrudra-website-neon.vercel.app/' } },
      { role: 'Founder', org: 'EAIx · AI × Cybersecurity Community', dates: 'Present',
        text: 'Student technical community focused on AI guardrails and cybersecurity.',
        link: { label: 'Community website', url: 'https://cyberbase-nine.vercel.app/' } },
    ],
    link: 'leadership.html',
  },

  achievements: {
    kicker: 'The Relic Vault',
    title: 'Achievements',
    awards: [
      { rank: 'National Qualifier', tier: 'gold', event: 'WHCL 2025', text: 'ICP Blockchain Developer track' },
      { rank: '1st Place', tier: 'gold', event: 'Cyberlinks', text: 'SRM MCET cybersecurity competition' },
      { rank: '1st Place', tier: 'gold', event: 'Engineering Day Contest', text: 'SRM MCET campus-wide tech competition' },
      { rank: '1st Place', tier: 'gold', event: 'Mini Project Expo', text: 'SRM MCET technical systems expo' },
      { rank: '2nd Place', tier: 'silver', event: 'Ideathon', text: 'PSG College of Technology' },
      { rank: '2nd Place', tier: 'silver', event: 'HackHive 2.0', text: 'SRM MCET hackathon' },
      { rank: '3rd Place', tier: 'bronze', event: 'Research Paper Presentation', text: 'NIT Trichy' },
      { rank: 'Pre-Finalist', tier: 'bronze', event: 'BNY Code Divas', text: 'Competitive programming track' },
    ],
    certifications: [
      { name: 'EY Green AI Skills Passport', issuer: 'Sustainability & AI for Green Economy' },
      { name: 'Cyber Job Simulation', issuer: 'Deloitte Australia (Forage)' },
      { name: 'Cybersecurity IAM Developer', issuer: 'Tata (Forage)' },
      { name: 'SQL Injection Security', issuer: 'Simplilearn' },
      { name: 'Data Structures', issuer: 'NIT Trichy' },
      { name: 'Introduction to LLMs', issuer: 'NPTEL' },
      { name: 'Spring 5 & Spring Boot Basics', issuer: 'Infosys Springboard' },
      { name: 'AI with Keras', issuer: 'Infosys' },
      { name: 'JavaScript Essentials', issuer: 'Udemy' },
    ],
  },

  contact: {
    kicker: 'The Messenger Shrine',
    title: 'Send a Message',
    text: 'Open to job opportunities, internships, project consulting, and research collaborations in cybersecurity and machine learning.',
  },
};
