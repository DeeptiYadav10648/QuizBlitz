export const ANSWER_THEMES = [
  {
    key: 'RED',
    color: '#ff8b7b',
    ink: '#171723',
    hover: '#C81633',
    border: '#FF4D6A',
    shape: '▲',
    label: 'Triangle'
  },
  {
    key: 'BLUE',
    color: '#a7b6ff',
    ink: '#171723',
    hover: '#1057AD',
    border: '#3B8CF0',
    shape: '●',
    label: 'Circle'
  },
  {
    key: 'YELLOW',
    color: '#ffe080',
    ink: '#171723',
    hover: '#BC8900',
    border: '#F5C038',
    shape: '♦',
    label: 'Diamond'
  },
  {
    key: 'GREEN',
    color: '#abefad',
    ink: '#171723',
    hover: '#1F710A',
    border: '#3DB81C',
    shape: '■',
    label: 'Square'
  }
];

export const BRAND_COLORS = {
  background: '#09061E',
  surface: '#1A114B',
  violet: '#7C3AED',
  kahootPurple: '#46178F'
};

export function getAnswerTheme(index) {
  return ANSWER_THEMES[index % ANSWER_THEMES.length];
}
