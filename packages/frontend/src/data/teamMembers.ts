export interface TeamProject {
  name: string;
  description: string;
  category: string;
  technologies: string[];
  repoUrl?: string;
  demoUrl?: string;
}

export interface TeamExperience {
  organization: string;
  role?: string;
  note: string;
}

export interface TeamAchievement {
  title: string;
  attribution: string;
  sourceNote: string;
}

export interface TeamSkillGroup {
  category: string;
  items: string[];
}

export interface TeamMember {
  id: string;
  slug: string;
  initials: string;
  image?: string;
  name: string;
  handle: string;
  shortIntroduction: string;
  biography: string[];
  education: string[];
  domains: string[];
  skillGroups: TeamSkillGroup[];
  projects: TeamProject[];
  experience: TeamExperience[];
  achievements: TeamAchievement[];
  links: {
    github: string;
    linkedin: string;
    portfolio?: string;
    venture?: {
      label: string;
      url: string;
    };
  };
}

export const TEAM_MEMBERS: TeamMember[] = [
  {
    id: 'rishvin-reddy',
    slug: 'rishvin-reddy',
    initials: 'RR',
    image: '/team/rishvin-reddy.png',
    name: 'Rishvin Reddy',
    handle: '@rishvinreddy',
    shortIntroduction: 'Software Engineering · Full-Stack Development · Cybersecurity · IoT · Blockchain',
    biography: [
      'Rishvin Reddy is pursuing a B.Tech in Computer Science and Engineering at Woxsen University (Class of 2028), specializing in Blockchain, Internet of Things, and Cybersecurity.',
      'His publicly documented engineering work spans full-stack web applications, defensive cybersecurity tooling, digital forensics and incident response, connected IoT systems, and blockchain-backed software.',
      'He is the founder of Rishvin Labs, an independent technology and software engineering venture focused on developer tools and security-oriented systems.'
    ],
    education: [
      'B.Tech Computer Science and Engineering — Woxsen University (Class of 2028)',
      'Specialization: Blockchain, Internet of Things, and Cybersecurity'
    ],
    domains: [
      'Full-Stack Application Development',
      'Cybersecurity & Defensive Tooling',
      'Digital Forensics & Incident Response',
      'IoT & Embedded Systems',
      'Blockchain-Backed Systems',
      'Developer Tools & Product Engineering'
    ],
    skillGroups: [
      { category: 'Programming Languages', items: ['TypeScript', 'JavaScript', 'Python'] },
      { category: 'Frameworks & Libraries', items: ['React', 'Next.js', 'Node.js'] },
      { category: 'Domain Technologies', items: ['Cybersecurity Tooling', 'Digital Forensics', 'IoT Systems', 'Blockchain'] }
    ],
    projects: [
      {
        name: 'Releascope',
        category: 'Software Delivery Intelligence',
        description: 'Evidence-backed CI/CD diagnostics, local AI-assisted code investigation, and release assurance platform developed with Build Bros.',
        technologies: ['TypeScript', 'React', 'Express', 'SQLite'],
        repoUrl: 'https://github.com/RishvinReddy/releascope'
      },
      {
        name: 'ForensiX',
        category: 'Digital Forensics',
        description: 'Publicly documented digital forensics and incident-response tooling.',
        technologies: ['Python', 'Forensics']
      },
      {
        name: 'PrismTransfer',
        category: 'Software Systems',
        description: 'Publicly documented data transfer and utility application.',
        technologies: ['TypeScript', 'Web']
      },
      {
        name: 'ChainForensics',
        category: 'Blockchain & Forensics',
        description: 'Publicly documented blockchain inspection and forensic analysis project.',
        technologies: ['Blockchain', 'Python']
      },
      {
        name: 'NetInspect',
        category: 'Network Security',
        description: 'Publicly documented network inspection and security analysis tool.',
        technologies: ['Networking', 'Security']
      },
      {
        name: 'AI Security Guardian',
        category: 'Security Engineering',
        description: 'Publicly documented security-focused monitoring and defensive analysis project.',
        technologies: ['Security', 'AI']
      }
    ],
    experience: [
      {
        organization: 'Rishvin Labs',
        role: 'Founder',
        note: 'Independent technology and software engineering venture building software products and developer tools.'
      }
    ],
    achievements: [],
    links: {
      github: 'https://github.com/RishvinReddy',
      linkedin: 'https://www.linkedin.com/in/rishvinreddy/',
      portfolio: 'https://rishvin-reddy-portfolio.vercel.app/',
      venture: {
        label: 'Rishvin Labs',
        url: 'https://rishvin-labs.vercel.app/'
      }
    }
  },
  {
    id: 'navari-yashwanth-reddy',
    slug: 'navari-yashwanth-reddy',
    initials: 'NY',
    image: '/team/navari-yashwanth-reddy.png',
    name: 'Navari Yashwanth Reddy',
    handle: '@yashwanthreddy',
    shortIntroduction: 'Data Science · Machine Learning · Full-Stack Development · Computer Vision · IoT',
    biography: [
      'Navari Yashwanth Reddy is pursuing a B.Tech in Data Science at Woxsen University, working across machine learning, computer vision, full-stack web engineering, and connected IoT systems.',
      'His public portfolio documents applied AI and developer-tooling projects spanning agricultural assistance, object detection, facial emotion recognition, and project packaging utilities.'
    ],
    education: [
      'B.Tech Data Science — Woxsen University'
    ],
    domains: [
      'Data Science & Analytics',
      'Machine Learning & Deep Learning',
      'Computer Vision',
      'Full-Stack Web Development',
      'IoT & Embedded Systems',
      'Cloud & API Engineering'
    ],
    skillGroups: [
      { category: 'Programming Languages', items: ['Python', 'TypeScript'] },
      { category: 'ML & Computer Vision', items: ['PyTorch', 'TensorFlow', 'OpenCV', 'YOLO'] },
      { category: 'Web & Backend', items: ['React', 'FastAPI', 'Flask', 'PostgreSQL'] },
      { category: 'Domain Technologies', items: ['IoT Systems', 'Cloud & API Engineering'] }
    ],
    projects: [
      {
        name: 'AgriSathi — Smart Farmer Assistant',
        category: 'Applied Machine Learning',
        description: 'Publicly documented smart agriculture assistant documented on his portfolio.',
        technologies: ['Python', 'Machine Learning']
      },
      {
        name: 'NeuroVision',
        category: 'Computer Vision',
        description: 'Computer vision and object detection system.',
        technologies: ['Python', 'OpenCV', 'YOLO']
      },
      {
        name: 'DeveloperZip',
        category: 'Developer Tooling',
        description: 'Developer project packaging utility.',
        technologies: ['TypeScript', 'Tooling']
      },
      {
        name: 'SupportSphere-AI',
        category: 'Full-Stack & AI',
        description: 'AI-assisted support system documented on GitHub.',
        technologies: ['React', 'TypeScript', 'Python']
      },
      {
        name: 'DeepFER',
        category: 'Deep Learning',
        description: 'Facial emotion recognition model and application.',
        technologies: ['Python', 'TensorFlow', 'PyTorch']
      }
    ],
    experience: [],
    achievements: [
      {
        title: 'IoT Connectivity Device — Design No. 470097-001',
        attribution: 'Listed on public portfolio and GitHub as a Government of India registered design patent.',
        sourceNote: 'Self-published portfolio claim; independent of Releascope.'
      }
    ],
    links: {
      github: 'https://github.com/YashwanthNavari',
      linkedin: 'https://www.linkedin.com/in/navari-yashwanth-reddy-4a7065357/',
      portfolio: 'https://navariyashwanthreddy.vercel.app/'
    }
  },
  {
    id: 'pocharam-gayathri',
    slug: 'pocharam-gayathri',
    initials: 'PG',
    image: '/team/pocharam-gayathri.png',
    name: 'Pocharam Gayathri',
    handle: '@gayathri_pocharam',
    shortIntroduction: 'Data Science · Full-Stack Development · UI/UX · Smart Systems · IoT',
    biography: [
      'Pocharam Gayathri is pursuing a B.Tech in Computer Science Engineering at Woxsen University, focusing on data science, full-stack development, UI/UX design, and smart IoT applications.',
      'Her public portfolio highlights community-impact platforms, energy analytics, interactive web interfaces, and sensor-driven smart systems.'
    ],
    education: [
      'B.Tech Computer Science Engineering — Woxsen University'
    ],
    domains: [
      'Data Science & Analytics',
      'Full-Stack Development',
      'UI/UX Design',
      'Machine Learning',
      'IoT & Smart Applications'
    ],
    skillGroups: [
      { category: 'Programming Languages', items: ['Python', 'JavaScript', 'C', 'C++'] },
      { category: 'Frameworks & Libraries', items: ['React', 'Node.js', 'Flask'] },
      { category: 'Databases', items: ['SQL', 'MongoDB'] },
      { category: 'Domain Technologies', items: ['UI/UX Design', 'Machine Learning', 'IoT Systems'] }
    ],
    projects: [
      {
        name: 'FoodBridge',
        category: 'Full-Stack Platform',
        description: 'Food donation and distribution platform documented on her public portfolio.',
        technologies: ['React', 'Node.js', 'MongoDB']
      },
      {
        name: 'Smart Energy AI',
        category: 'Data Science & Smart Systems',
        description: 'Energy analysis and smart-system application.',
        technologies: ['Python', 'Machine Learning']
      },
      {
        name: 'Portfolio OS',
        category: 'UI/UX & Frontend',
        description: 'OS-inspired interactive web portfolio experience.',
        technologies: ['React', 'JavaScript', 'UI/UX']
      },
      {
        name: 'Smart Irrigation & Waste Management Systems',
        category: 'IoT Systems',
        description: 'Connected sensor-driven irrigation and smart dustbin projects.',
        technologies: ['C++', 'IoT', 'Sensors']
      }
    ],
    experience: [],
    achievements: [
      {
        title: 'Registered Design Patent — Design No. 470097-001',
        attribution: 'Identified on her public portfolio as co-inventor of a Government of India registered design patent.',
        sourceNote: 'Self-published portfolio claim; independent of Releascope.'
      }
    ],
    links: {
      github: 'https://github.com/Gayathripocharam',
      linkedin: 'https://www.linkedin.com/in/gayathripocharam/',
      portfolio: 'https://gayathripocharam.github.io/'
    }
  },
  {
    id: 'guggilla-yogamruth-reddy',
    slug: 'guggilla-yogamruth-reddy',
    initials: 'YR',
    image: '/team/guggilla-yogamruth-reddy.png',
    name: 'Guggilla Yogamruth Reddy',
    handle: '@yogamruth',
    shortIntroduction: 'Computer Science · Network Security · Cryptography · Biometric Systems · IoT',
    biography: [
      'Guggilla Yogamruth Reddy is pursuing a B.Tech in Computer Science and Engineering at Woxsen University.',
      'His public GitHub and LinkedIn profiles document engineering work in network security analysis, cryptography, intrusion detection, biometric face-mesh verification, and IoT-integrated applications.'
    ],
    education: [
      'B.Tech Computer Science and Engineering — Woxsen University'
    ],
    domains: [
      'Network Security',
      'Cryptography & Secure Communications',
      'Intrusion Detection',
      'Biometric & Face-Mesh Verification',
      'IoT-Integrated Applications'
    ],
    skillGroups: [
      { category: 'Security & Biometrics', items: ['Network Security', 'Cryptography', 'Intrusion Detection', 'MediaPipe'] },
      { category: 'Domain Technologies', items: ['Biometric Verification', 'IoT Systems', 'Secure Communications'] }
    ],
    projects: [
      {
        name: 'SecureComm',
        category: 'Network Security',
        description: 'Network security analysis framework documented on GitHub.',
        technologies: ['Network Security', 'Cryptography'],
        repoUrl: 'https://github.com/YogamruthReddy/SecureComm'
      },
      {
        name: 'Face Mesh Verification System',
        category: 'Biometric Systems',
        description: 'MediaPipe-based facial landmark verification system.',
        technologies: ['MediaPipe', 'Biometrics'],
        repoUrl: 'https://github.com/YogamruthReddy/face-mesh-verification-system'
      },
      {
        name: 'IoT-Integrated Waste Management System',
        category: 'IoT Systems',
        description: 'IoT-integrated waste management application described on his public LinkedIn profile.',
        technologies: ['IoT', 'Embedded Systems']
      },
      {
        name: 'AgroHub',
        category: 'Smart Agriculture',
        description: 'Smart agriculture application described on his public LinkedIn profile.',
        technologies: ['Smart Systems', 'Web']
      }
    ],
    experience: [
      {
        organization: 'Robas Research Private Limited',
        note: 'Experience associated with Robas Research Private Limited as listed on his public LinkedIn profile.'
      }
    ],
    achievements: [],
    links: {
      github: 'https://github.com/YogamruthReddy',
      linkedin: 'https://www.linkedin.com/in/yogamruthreddy/',
      portfolio: 'https://yogamruthreddy.vercel.app/'
    }
  }
];

export function getTeamMemberBySlug(slug: string): TeamMember | undefined {
  return TEAM_MEMBERS.find((m) => m.slug === slug);
}
