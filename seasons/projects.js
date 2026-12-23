// Every project, newest first. `featured: true` hangs its lantern on the tree, eight at most; the others
// stay on the all-projects page. Tools that appear in several featured projects tie those lanterns together.
//   shape  round | tall | drum | drop | gourd | hexagon | melon      mark  the drawing on the lantern, on a 24 × 24 grid
const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;

export const PROJECTS = [
  {
    slug: 'outpost-07', name: 'Outpost 07', kind: 'NASA Space Apps hackathon', shape: 'round', featured: true, color: '#ff9d3c', ink: '#a8480f',
    summary: 'A Roblox lunar mission trainer using NASA space-weather data. It earned Galactic Problem Solver recognition.',
    image: 'assets/outpost/outpost.webp', alt: 'The lunar outpost in the game',
    tools: ['Roblox Studio', 'Luau', 'Blender', 'Python', 'NASA data'],
    mark: 'M17.5 15.5A8 8 0 1 1 10 4.2a6.4 6.4 0 0 0 7.5 11.3zM17.5 4v5M15 6.5h5'
  },
  {
    slug: 'machine-learning', name: 'Parkinson’s Disease Prediction', short: 'Parkinson’s prediction', kind: 'Machine learning', shape: 'tall', featured: true, color: '#ff6f7d', ink: '#a02643',
    summary: 'I compared Decision Tree and AdaBoost models on voice measurements. AdaBoost reached 94.87% on 39 held-out recordings.',
    image: 'assets/ml-model-comparison-display.webp', alt: 'Chart comparing the two models',
    tools: ['Python', 'scikit-learn'],
    mark: 'M2.5 12.5h4l2.3-6 4 12 3-8.5 1.5 2.5h4.2'
  },
  {
    slug: 'road-safety', name: 'Road Safety & Infrastructure Analysis', short: 'Road safety', kind: 'Data analytics', shape: 'hexagon', featured: true, color: '#ffc53d', ink: '#8a5a08',
    summary: 'My Power BI analysis of Singapore road infrastructure, accidents, injuries and deaths.',
    image: 'assets/road-safety-cover-display.webp', alt: 'Cover of the road safety analysis',
    tools: ['Power BI', 'Pandas', 'Python'],
    mark: 'M8 3.5 4 20.5M16 3.5l4 17M12 4v3M12 10.5v3M12 17v3.5'
  },
  {
    slug: 'cloud-computing', name: 'AWS Music Store Web Application', short: 'AWS music store', kind: 'Cloud computing', shape: 'gourd', featured: true, color: '#ff7a4a', ink: '#a53a14',
    summary: 'A nine-instrument catalogue on AWS, with MySQL product data and S3 images.',
    image: 'assets/cloud-storefront-1-display.webp', alt: 'The music store’s catalogue page',
    tools: ['AWS', 'EC2', 'S3', 'CloudWatch', 'MySQL', 'Python'],
    mark: `M9.3 17.5V6l10-2v11.5${circle(6.8, 17.5, 2.5)}${circle(16.8, 15.5, 2.5)}`
  },
  {
    slug: 'data-engineering', name: 'NESSO Safety Monitoring System', short: 'NESSO safety monitor', kind: 'Data engineering', shape: 'drop', featured: true, color: '#ffb05c', ink: '#96500f',
    summary: 'Four wearables that collect movement readings and flag possible safety incidents. I built the Python launcher.',
    image: 'assets/project-data-fast.webp', alt: 'A NESSO wearable used in the project',
    tools: ['Python', 'BLE', 'MySQL', 'Power BI', 'Arduino', 'Sensors'],
    mark: 'M3 17.5h18M5 17.5V15a7 7 0 0 1 14 0v2.5M10 12V6.5h4V12'
  },
  {
    slug: 'iot-sustainable-living', name: 'IoT System for Sustainable Household Living', short: 'Smart household', kind: 'Internet of Things', shape: 'drum', featured: true, color: '#e8d06a', ink: '#5f6412',
    summary: 'An Arduino and Raspberry Pi prototype that handles ventilation, lighting, soil moisture and doorway alerts.',
    image: 'assets/iot-hardware-workbench-display.webp', alt: 'The household prototype on the workbench',
    tools: ['Arduino', 'Raspberry Pi', 'ZigBee', 'ThingSpeak', 'Sensors', 'Python'],
    mark: 'M3.5 11.5 12 4l8.5 7.5M6 10v10h12V10M12 20v-6M12 16c0-2.5 1.3-3.8 3.6-3.8 0 2.5-1.3 3.8-3.6 3.8'
  },
  {
    slug: 'engineering-exploration', name: 'Tri-Star Wheel Prototype', short: 'Tri-star wheel', kind: 'Engineering', shape: 'melon', featured: true, color: '#ff8f6b', ink: '#9c3b1c',
    summary: 'Our small-scale tri-star wheel for climbing curbs, with an Arduino-controlled motor circuit.',
    image: 'assets/project-engineering-display.webp', alt: 'The tri-star wheel prototype',
    tools: ['Arduino', 'DC motor'],
    mark: `M12 12V8.5M12 12l-3.5 2.3M12 12l3.5 2.3${circle(12, 5.4, 3)}${circle(5.9, 16, 3)}${circle(18.1, 16, 3)}`
  }
];

// Icons already used in the skills section, for the tools that have one.
export const TOOL_ICONS = {
  Python: 'python', 'scikit-learn': 'scikit-learn', 'Power BI': 'power-bi', Pandas: 'pandas', AWS: 'aws', EC2: 'ec2', S3: 's3',
  CloudWatch: 'cloudwatch', MySQL: 'mysql', BLE: 'bluetooth', Arduino: 'arduino', Sensors: 'sensors', 'Raspberry Pi': 'raspberry-pi', ZigBee: 'zigbee'
};
