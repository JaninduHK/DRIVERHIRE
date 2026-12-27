import Svg, { G, Path } from 'react-native-svg';

// The three-burst firework from the design's Home header (Dec 2026 / New Year).
const GOLD = ['M114.6 36.1L130.5 39.4', 'M112.1 41.2L124.2 51.9', 'M107.4 44.2L112.6 59.6', 'M101.9 44.6L98.6 60.5', 'M96.8 42.1L86.1 54.2', 'M93.8 37.4L78.4 42.6', 'M93.4 31.9L77.5 28.6', 'M95.9 26.8L83.8 16.1', 'M100.6 23.8L95.4 8.4', 'M106.1 23.4L109.4 7.5', 'M111.2 25.9L121.9 13.8', 'M114.2 30.6L129.6 25.4'];
const MINT = ['M53.9 25.2L62.7 27.0', 'M51.7 28.7L57.3 35.7', 'M47.8 30.0L47.6 39.0', 'M44.0 28.5L38.1 35.2', 'M42.1 24.9L33.2 26.2', 'M42.9 20.9L35.2 16.2', 'M46.1 18.3L43.2 9.8', 'M50.2 18.4L53.5 10.0', 'M53.3 21.1L61.2 16.8'];
const WHITE = ['M65.9 64.8L71.8 66.0', 'M64.2 67.3L67.5 72.3', 'M61.2 67.9L60.0 73.8', 'M58.7 66.2L53.7 69.5', 'M58.1 63.2L52.2 62.0', 'M59.8 60.7L56.5 55.7', 'M62.8 60.1L64.0 54.2', 'M65.3 61.8L70.3 58.5'];

export function Firework() {
  return (
    <Svg width={150} height={86} viewBox="0 0 150 86" fill="none">
      <G stroke="#ffd23f" strokeWidth={2.4} strokeLinecap="round">
        {GOLD.map((d) => <Path key={d} d={d} />)}
      </G>
      <G stroke="#a9e6c4" strokeWidth={2} strokeLinecap="round">
        {MINT.map((d) => <Path key={d} d={d} />)}
      </G>
      <G stroke="#fff" strokeWidth={1.8} strokeLinecap="round">
        {WHITE.map((d) => <Path key={d} d={d} />)}
      </G>
    </Svg>
  );
}
