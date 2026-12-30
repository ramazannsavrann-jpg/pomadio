import { createContext, useContext, type ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';

const women = {
  dark: false, bg: '#FFFAF9', ink: '#3A2230', mut: '#6A4B5B', soft: '#F8E4E8', act: '#A83E66', actInk: '#FFFFFF',
  star: '#C4567D', line: '#EBCFD7', off: '#D9B4C0', bad: '#A3281F', shade: 'rgba(58,34,48,0.5)',
  tins: ['#F3C2D0', '#F7D2BD', '#DCCFEF', '#C9DDF0', '#F0D9E6'],
};
const men: typeof women = {
  dark: true, bg: '#2B211D', ink: '#F6ECE3', mut: '#DCCDC2', soft: '#41332D', act: '#EBCBB2', actInk: '#2B1C15',
  star: '#EBCBB2', line: '#5A4840', off: '#6E5A50', bad: '#FFB4A6', shade: 'rgba(0,0,0,0.6)',
  tins: ['#EBCBB2', '#A9C6DA', '#DDD2C8', '#E3B7AE', '#C6BEDD'],
};
export type Colors = typeof women;
const Ctx = createContext<Colors>(women);
export const useC = () => useContext(Ctx);
/** Erkek kuaförü koyu, kadın ve karma dükkan renkli görünür. */
export const Theme = ({ dark, children }: { dark: boolean; children: ReactNode }) =>
  <Ctx.Provider value={dark ? men : women}>{children}</Ctx.Provider>;

/** Tablet düzeni markaya değil genişliğe bakar: iPad, Android tablet ve bölünmüş ekran aynı kuraldan geçer. */
export const useWide = () => useWindowDimensions().width >= 768;

export const font = { regular: 'ReadexPro_400Regular', bold: 'ReadexPro_600SemiBold' };
