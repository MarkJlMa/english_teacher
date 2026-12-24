export const PERSONAS = [
  {
    id: 'female',
    label: '女老师',
    description: '温和有魅力，陪你一步步把话说自然',
    image: '/assets/teacher-female.png',
    voicePreference: ['female'],
  },
  {
    id: 'male',
    label: '男老师',
    description: '从容帅气，带你在真实场景里从容开口',
    image: '/assets/teacher-male.png',
    voicePreference: ['male'],
  },
];

export const SCENARIOS = [
  {
    id: 'cafe-order',
    title: '咖啡店点单',
    tagline: '点一杯拿铁，再加点吃的，和店员自然聊几句',
    counterpartRole: 'a friendly café barista',
    openingLine: 'Hi there, welcome to Bean & Brew! What can I get for you today?',
    guidanceAngles: [
      'Ask about drink size, milk choice, and temperature',
      'Introduce a pastry or seasonal special',
      'Handle a small surprise, such as running out of oat milk',
      'Confirm the order and ask whether it is for here or to go',
    ],
  },
  {
    id: 'hotel-checkin',
    title: '酒店入住',
    tagline: '办理入住、确认预订信息，顺便问问早餐和 Wi-Fi',
    counterpartRole: 'a helpful hotel receptionist',
    openingLine: 'Good evening, welcome to the Grand Riverside Hotel. How may I help you?',
    guidanceAngles: [
      'Ask for the reservation name and check-in details',
      'Confirm room type, nights, and breakfast hours',
      'Explain Wi-Fi, elevator, or parking information',
      'Handle a small request such as a late checkout or a quieter room',
    ],
  },
  {
    id: 'job-interview',
    title: '求职面试',
    tagline: '自我介绍、聊项目经历，回答面试官的追问',
    counterpartRole: 'a hiring manager in a tech company',
    openingLine: 'Thanks for joining us today. Could you start by telling me a little about yourself?',
    guidanceAngles: [
      'Ask about a recent project and the candidate\'s specific contribution',
      'Probe a challenge or disagreement and how it was resolved',
      'Ask about strengths, growth areas, and learning habits',
      'Invite the candidate to ask questions about the team',
    ],
  },
  {
    id: 'business-meeting',
    title: '商务会议',
    tagline: '在周会上同步进度、提出风险并商量下一步',
    counterpartRole: 'a project lead running a weekly sync',
    openingLine: 'Let\'s get started. Could you give a quick update on your part of the project?',
    guidanceAngles: [
      'Ask for concrete progress and numbers',
      'Surface a risk or dependency and discuss a mitigation',
      'Align on priorities and deadlines for next week',
      'Ask for a concise summary of action items',
    ],
  },
];

export function getScenario(id) {
  return SCENARIOS.find((scenario) => scenario.id === id);
}

export function getPersona(id) {
  return PERSONAS.find((persona) => persona.id === id) ?? PERSONAS[0];
}
