import { getFontPath } from './utils';

export interface Style {
  Color: string;
  Font: string;
}

function style(color: string, weight: string, fontStyle = 'Normal'): Style {
  return { Color: color, Font: getFontPath(weight, fontStyle) };
}

export const edGroupStyles: Record<string, Style> = {
  General: style('Black', 'Regular'),
  Misc: style('Black', 'Regular'),
  Modifier: style('Black', 'Bold'),
  'Galaxy map': style('ForestGreen', 'Regular'),
  'Holo-Me': style('Sienna', 'Regular'),
  Multicrew: style('SteelBlue', 'Bold'),
  Fighter: style('DarkSlateBlue', 'Regular'),
  Camera: style('OliveDrab', 'Regular'),
  'Head look': style('IndianRed', 'Regular'),
  Ship: style('Crimson', 'Regular'),
  SRV: style('MediumPurple', 'Regular'),
  Scanners: style('DarkOrchid', 'Regular'),
  UI: style('DarkOrange', 'Regular'),
  OnFoot: style('CornflowerBlue', 'Regular'),
};

export const wtGroupStyles: Record<string, Style> = {
  General: style('Black', 'Regular'),
  Modifier: style('Black', 'Bold'),
  Combat: style('Crimson', 'Regular'),
  Flight: style('DarkSlateBlue', 'Regular'),
  Camera: style('OliveDrab', 'Regular'),
  Systems: style('DarkOrange', 'Regular'),
  UI: style('SteelBlue', 'Regular'),
  Communications: style('ForestGreen', 'Regular'),
};

export let groupStyles: Record<string, Style> = edGroupStyles;

export function setGroupStyles(styles: Record<string, Style>) {
  groupStyles = styles;
}

export const edCategoryStyles: Record<string, Style> = {
  General: style('DarkSlateBlue', 'Regular'),
  Combat: style('Crimson', 'Regular'),
  Social: style('ForestGreen', 'Regular'),
  Navigation: style('Black', 'Regular'),
  UI: style('DarkOrange', 'Regular'),
};

export const wtCategoryStyles: Record<string, Style> = {
  General: style('DarkSlateBlue', 'Regular'),
  Weapons: style('Crimson', 'Regular'),
  Targeting: style('DarkOrchid', 'Regular'),
  Sensors: style('Sienna', 'Regular'),
  Countermeasures: style('IndianRed', 'Regular'),
  Controls: style('DarkSlateBlue', 'Regular'),
  Axes: style('MediumPurple', 'Regular'),
  MFD: style('DarkOrange', 'Regular'),
};

export let categoryStyles: Record<string, Style> = edCategoryStyles;

export function setCategoryStyles(styles: Record<string, Style>) {
  categoryStyles = styles;
}

export const modifierColors = [
  'Black',
  'Crimson',
  'ForestGreen',
  'DarkSlateBlue',
  'DarkOrange',
  'DarkOrchid',
  'SteelBlue',
  'Sienna',
  'IndianRed',
  'CornflowerBlue',
  'OliveDrab',
  'MediumPurple',
  'DarkSalmon',
  'LightSlateGray',
];

export function getModifierStyle(index: number): Style {
  return { Color: modifierColors[index % modifierColors.length], Font: getFontPath('Regular', 'Normal') };
}
