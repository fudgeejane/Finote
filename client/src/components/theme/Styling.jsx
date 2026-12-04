import { useDarkMode } from './DarkModeContext';

export default function Styling() {
  const { darkMode } = useDarkMode();
  const primaryText = darkMode ? 'text-[#E8E8E8]' : 'text-[#262626]';
  const primaryTextColor = darkMode ? '#E8E8E8' : '#262626';
  const secondaryText = darkMode ? 'text-[#B0B0B0]' : 'text-[#595959]';
  const greenText = darkMode ? 'text-green-400' : 'text-green-700';
  const orangeText = darkMode ? 'text-orange-400' : 'text-orange-600';
  const yellowText = darkMode ? 'text-yellow-300' : 'text-yellow-800';
  const redText = darkMode ? 'text-red-400' : 'text-red-700';
  const blueText = darkMode ? 'text-blue-400' : 'text-blue-700';
  const grayText = darkMode ? 'text-gray-400' : 'text-gray-600';
  const purpleText = darkMode ? 'text-purple-300' : 'text-purple-700';

  const theme = {
    // Notes workspace palette, consumed by NotesPage through its CSS custom properties.
    notesCssVars: darkMode
      ? {
          '--bg': '#141311', '--surface': '#1A1816', '--surface-2': '#221F1C',
          '--surface-3': '#2A2824', '--border': '#3A362F', '--text': '#F2EEE6',
          '--text-body': '#D9D4CA', '--text-muted': '#A8A297', '--accent': '#9CC9A8',
          '--accent-ink': '#14211A',
          '--note-table-header-bg': 'rgb(59 130 246 / 0.2)',
          '--note-text-default': primaryTextColor,
          '--note-text-green': '#4ade80', '--note-text-orange': '#fb923c',
          '--note-text-yellow': '#fde047', '--note-text-red': '#f87171',
          '--note-text-blue': '#60a5fa', '--note-text-gray': '#9ca3af',
          '--note-text-purple': '#d8b4fe',
        }
      : {
          '--bg': '#F4F1EA', '--surface': '#FFFFFF', '--surface-2': '#F0EDE6',
          '--surface-3': '#E8E4DC', '--border': '#D5D0C6', '--text': '#26231F',
          '--text-body': '#49453F', '--text-muted': '#68635B', '--accent': '#28663E',
          '--accent-ink': '#FFFFFF',
          '--note-table-header-bg': 'rgb(191 219 254 / 0.5)',
          '--note-text-default': primaryTextColor,
          '--note-text-green': '#15803d', '--note-text-orange': '#ea580c',
          '--note-text-yellow': '#854d0e', '--note-text-red': '#b91c1c',
          '--note-text-blue': '#1d4ed8', '--note-text-gray': '#4b5563',
          '--note-text-purple': '#7e22ce',
        },
    themeTransition: 'transition-colors duration-300 ease-in-out',
    greenText,
    orangeText,
    noteTextColorPalette: [
      { value: 'default', label: 'Default', className: primaryText },
      { value: 'green', label: 'Green', className: greenText },
      { value: 'orange', label: 'Orange', className: orangeText },
      { value: 'yellow', label: 'Yellow', className: yellowText },
      { value: 'red', label: 'Red', className: redText },
      { value: 'blue', label: 'Blue', className: blueText },
      { value: 'gray', label: 'Gray', className: grayText },
      { value: 'purple', label: 'Purple', className: purpleText },
    ],
    // Complete profile form tokens
    profileErrorText: darkMode ? 'text-red-300' : 'text-red-700',
    profileFocus: darkMode
      ? 'focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30'
      : 'focus:border-blue-600 focus:ring-2 focus:ring-blue-600/25',
    profileDisabled: darkMode
      ? 'disabled:cursor-not-allowed disabled:bg-gray-800 disabled:text-gray-400'
      : 'disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500',
    profileGhostButton: darkMode
      ? 'cursor-pointer rounded-lg border border-gray-600 bg-gray-800 text-gray-100 hover:bg-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 disabled:cursor-not-allowed disabled:opacity-50'
      : 'cursor-pointer rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50',
    profileSurfaceShadow: darkMode
      ? 'shadow-[0_8px_30px_rgba(0,0,0,0.4)]'
      : 'shadow-[0_8px_30px_rgba(15,23,42,0.08)]',
    profileAvatarBg: darkMode ? 'bg-blue-950/50' : 'bg-blue-50',

    // Backgrounds (dark: secondary sits lighter than primary, like white on #FAFAFA in light)
    primaryBg: darkMode ? 'bg-[#171717]' : 'bg-[#FAFAFA]',
    primaryBgHover: darkMode ? 'hover:bg-[#202020]' : 'hover:bg-[#F0F0F0]',
    secondaryBg: darkMode ? 'bg-[#121212]' : 'bg-[#F2F2F2]',
    finniePageBg: darkMode ? 'bg-[#161616]' : 'bg-[#F5F6F8]',
    finniePanelBg: darkMode ? 'bg-[#1C1C1C]' : 'bg-white',
    finnieSidebarBg: darkMode ? 'bg-[#181818]' : 'bg-[#F8F9FB]',
    finnieBorder: darkMode ? 'border-[#303030]' : 'border-[#E4E6EB]',
    finnieHover: darkMode ? 'hover:bg-[#272727]' : 'hover:bg-[#EEF0F4]',
    finnieMutedText: darkMode ? 'text-[#A4A4A4]' : 'text-[#6B7280]',
    finniePlaceholder: darkMode ? 'placeholder:text-[#A4A4A4]' : 'placeholder:text-[#6B7280]',

    pageHeaderText: 'font-serif text-2xl font-semibold sm:text-3xl md:text-4xl',
    pageSubheadText: `mt-2 max-w-2xl text-base ${secondaryText}`,

    sidebarBg: darkMode ? 'bg-[#12141B]' : 'bg-[#FAFAFD]',
    sidebarActiveBg: darkMode ? 'bg-[#242642]' : 'bg-[#E9E9FF]',
    sidebarText: darkMode ? 'text-[#E7E9F2]' : 'text-[#20243A]',
    sidebarMutedText: darkMode ? 'text-[#979DAF]' : 'text-[#646B80]',
    sidebarAccentText: darkMode ? 'text-[#C4C2FF]' : 'text-[#4F46E5]',
    sidebarAccentBg: darkMode ? 'bg-[#5549ED]' : 'bg-[#5146E8]',
    sidebarTextHover: darkMode ? 'hover:text-[#E7E9F2]' : 'hover:text-[#20243A]',
    notebookAccentTones: darkMode
      ? [
          { text: 'text-emerald-400', line: 'bg-emerald-400' },
          { text: 'text-blue-400', line: 'bg-blue-400' },
          { text: 'text-violet-400', line: 'bg-violet-400' },
          { text: 'text-amber-400', line: 'bg-amber-400' },
        ]
      : [
          { text: 'text-emerald-700', line: 'bg-emerald-500' },
          { text: 'text-blue-700', line: 'bg-blue-500' },
          { text: 'text-violet-700', line: 'bg-violet-500' },
          { text: 'text-amber-700', line: 'bg-amber-500' },
        ],
    headerBg: darkMode
      ? 'bg-[#0A0A0A]/70 backdrop-blur-xl border-b border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.4)]'
      : 'bg-white/70 backdrop-blur-xl border-b border-black/5 shadow-[0_8px_32px_rgba(15,23,42,0.08)]',
    headerNavText: darkMode
      ? 'text-gray-300 hover:text-blue-400'
      : 'text-gray-600 hover:text-blue-700',

    // Borders / dividers
    border: darkMode ? 'border-[#262626]' : 'border-[#E0E0E0]',
    divide: darkMode ? 'divide-[#3A3A3A]' : 'divide-[#E0E0E0]',

    // Hovers
    secondaryBgHover: darkMode ? 'hover:bg-[#1A1A1A] cursor-pointer' : 'hover:bg-[#EDEDED] cursor-pointer',
    headerHover: darkMode ? 'hover:bg-[#2e2e2e]' : 'hover:bg-[#f0f0f0]',

    secondaryBgActive: darkMode ? 'bg-[#262626]' : 'bg-[#EDEDED]',


    // Inputs
    input: darkMode
  ? 'focus:outline-none focus:ring-2 focus:ring-blue-400/30 focus:border-blue-400 bg-[#292929] border border-[#3A3A3A] text-[#E0E0E0] placeholder:text-[#8A8A8A]'
  : 'focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 bg-[#FAFAFA] border border-[#E0E0E0] text-[#333333] placeholder:text-[#707070]',
  input2: darkMode
  ? 'focus:outline-none focus:ring-2 focus:ring-blue-400/30 focus:border-blue-400 bg-[#292929] border-b border-[#3A3A3A] text-[#E0E0E0] placeholder:text-[#8A8A8A]'
  : 'focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 bg-[#FAFAFA] border-b border-[#E0E0E0] text-[#333333] placeholder:text-[#707070]',
    // Text
    primaryText,
    secondaryText,
    tertiaryText: darkMode ? 'text-[#8F8F8F]' : 'text-[#707070]',

    // Tabs
    activeTab: darkMode
      ? 'font-semibold border-b-2 border-blue-400 bg-blue-500/15 text-blue-200'
      : 'font-semibold border-b-2 border-blue-600 bg-blue-100 text-blue-800',

    stepTrack: darkMode ? 'bg-gray-700' : 'bg-gray-300',
    stepProgress: darkMode ? 'bg-blue-500' : 'bg-blue-600',
    // Buttons (light: 600 -> 700 on hover; dark: 700 -> 600 on hover; all keep white text >= 4.5:1)
    buttonBlue: `cursor-pointer disabled:cursor-not-allowed text-white disabled:opacity-50 ${darkMode ? 'bg-blue-700 hover:bg-blue-600' : 'bg-blue-600 hover:bg-blue-700'}`,
    buttonRed: `cursor-pointer disabled:cursor-not-allowed text-white disabled:opacity-50 ${darkMode ? 'bg-red-700 hover:bg-red-600' : 'bg-red-600 hover:bg-red-700'}`,
    buttonGray: darkMode
      ? 'cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed bg-gray-700 hover:bg-gray-600 text-gray-100'
      : 'cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed bg-gray-200 hover:bg-gray-300 text-gray-700 hover:text-gray-900',
    buttonFrost: darkMode
      ? 'cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 border border-white/10 bg-white/5 text-gray-100 shadow-sm backdrop-blur-xl transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400'
      : 'cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 border border-black/[0.06] bg-white/70 text-gray-700 shadow-sm backdrop-blur-xl transition-all duration-200 hover:border-black/[0.10] hover:bg-white hover:shadow-md active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500',
    // Primary: solid counterpart to buttonFrost (same transition, press scale, focus ring, soft edge)
    buttonPrimary: darkMode
      ? 'cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 border border-white/10 bg-blue-700 text-white transition-all duration-200 hover:bg-blue-600 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400'
      : 'cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 border border-blue-800/20 bg-blue-600 text-white transition-all duration-200 hover:bg-blue-700 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600',
    // Danger/delete: flat red counterpart to buttonPrimary, same border, transition, press scale and focus ring
    buttonDanger: darkMode
  ? 'cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 border border-white/10 bg-red-500/20 transition-all duration-200 hover:bg-red-500/30 hover:border-red-500/50 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400'
  : 'cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 border border-red-400/30 bg-red-200/50 text-red-600 transition-all duration-200 hover:bg-red-200/80 hover:border-red-400 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600',
    closeButton: darkMode
      ? 'font-extrabold cursor-pointer text-gray-400 hover:text-red-400'
      : 'font-extrabold cursor-pointer text-gray-500 hover:text-red-600',

    // Colored backgrounds (tinted surfaces: dark /20, light 100-200)
    yellowBg2: darkMode ? 'bg-yellow-500/15' : 'bg-yellow-200/50',
    redBg2: darkMode ? 'bg-red-400/20' : 'bg-red-200/50',
    blueBg: darkMode ? 'bg-blue-500/20' : 'bg-blue-100',
    blueBg2: darkMode ? 'bg-blue-500/20' : 'bg-blue-200/50',
    cyanBg2: darkMode ? 'bg-cyan-500/20' : 'bg-cyan-200/50',
    pinkBg2: darkMode ? 'bg-pink-500/20' : 'bg-pink-200/50',
    tealBg2: darkMode ? 'bg-teal-500/20' : 'bg-teal-200/50',
    greenBg2: darkMode ? 'bg-green-400/20' : 'bg-green-200/50',
    grayBg: darkMode ? 'bg-[#242526]/90' : 'bg-gray-100',
    grayBg2: darkMode ? 'bg-gray-500/10' : 'bg-gray-200/50',
    purpleBg2: darkMode ? 'bg-purple-500/20' : 'bg-purple-200/50',
    indigoBg2: darkMode ? 'bg-indigo-500/20' : 'bg-indigo-200/50',
    limeBg2: darkMode ? 'bg-lime-500/20' : 'bg-lime-200/50',

    shadow: darkMode
      ? 'shadow-[0_2px_6px_rgba(0,0,0,0.5)]'
      : 'shadow-[0_2px_6px_rgba(0,0,0,0.12)]',

    // Hover states are always one step stronger than the resting tint
    blueBg2hover: darkMode
      ? 'hover:bg-blue-500/30 hover:border-blue-500/50 cursor-pointer'
      : 'hover:bg-blue-200/80 hover:border-blue-400 cursor-pointer',
    yellowBg2hover: darkMode
      ? 'hover:bg-yellow-500/30 hover:border-yellow-500/50 cursor-pointer'
      : 'hover:bg-yellow-200/80 hover:border-yellow-400 cursor-pointer',
    purpleBg2hover: darkMode
      ? 'hover:bg-purple-500/30 hover:border-purple-500/50 cursor-pointer'
      : 'hover:bg-purple-200/80 hover:border-purple-400 cursor-pointer',
    redBg2Hover: darkMode
      ? 'hover:bg-red-500/30 hover:border-red-500/50 cursor-pointer'
      : 'hover:bg-red-200/80 hover:border-red-400 cursor-pointer',
    greenBg2Hover: darkMode
      ? 'hover:bg-green-500/30 hover:border-green-500/50 cursor-pointer'
      : 'hover:bg-green-200/80 hover:border-green-400 cursor-pointer',
      cyanBg2Hover: darkMode
      ? 'hover:bg-cyan-500/30 hover:border-cyan-500/50 cursor-pointer'
      : 'hover:bg-cyan-200/80 hover:border-cyan-400 cursor-pointer',
      pinkBg2Hover: darkMode
      ? 'hover:bg-pink-500/30 hover:border-pink-500/50 cursor-pointer'
      : 'hover:bg-pink-200/80 hover:border-pink-400 cursor-pointer',
      tealBg2Hover: darkMode
      ? 'hover:bg-teal-500/30 hover:border-teal-500/50 cursor-pointer'
      : 'hover:bg-teal-200/80 hover:border-teal-400 cursor-pointer',
      indigoBg2Hover: darkMode
      ? 'hover:bg-indigo-500/30 hover:border-indigo-500/50 cursor-pointer'
      : 'hover:bg-indigo-200/80 hover:border-indigo-400 cursor-pointer',
      limeBg2Hover: darkMode
      ? 'hover:bg-lime-500/30 hover:border-lime-500/50 cursor-pointer'
      : 'hover:bg-lime-200/80 hover:border-lime-400 cursor-pointer',
        grayBg2Hover: darkMode
      ? 'hover:bg-gray-500/40 hover:border-gray-500/50 cursor-pointer'
      : 'hover:bg-gray-300/80  cursor-pointer',

    // Text colors (dark: 300-400 for contrast on dark surfaces, light: 600-700)
    yellowText,
    redText,
    blueText,
    grayText,
    // Border colors
    yellowBorder: darkMode ? 'border-yellow-500/40' : 'border-yellow-400',
    redBorder: darkMode ? 'border-red-500/40' : 'border-red-300',
    blueBorder: darkMode ? 'border-blue-500/40' : 'border-blue-300',
    greenBorder: darkMode ? 'border-green-500/40' : 'border-green-300',
    purpleBorder: darkMode ? 'border-purple-500/40' : 'border-purple-300',
    cyanBorder: darkMode ? 'border-cyan-500/40' : 'border-cyan-300',
    pinkBorder: darkMode ? 'border-pink-500/40' : 'border-pink-300',
    tealBorder: darkMode ? 'border-teal-500/40' : 'border-teal-300',
    indigoBorder: darkMode ? 'border-indigo-500/40' : 'border-indigo-300',
    limeBorder: darkMode ? 'border-lime-500/40' : 'border-lime-300',

    // Answers
    correct: darkMode
      ? 'bg-green-500/25 text-green-100'
      : 'bg-green-100 text-green-900',
    wrong: darkMode
      ? 'bg-red-500/25 text-red-100'
      : 'bg-red-100 text-red-900',
    // Study tools
    studyMutedText: darkMode ? 'text-[#AEB7C6]' : 'text-[#596273]',
    studyPlaceholder: darkMode
      ? 'placeholder:text-[#AEB7C6]'
      : 'placeholder:text-[#596273]',
    studyAccent: darkMode ? 'accent-blue-400' : 'accent-blue-700',
    studyFocusRing: darkMode
      ? 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400'
      : 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700',
    studyPeerFocusRing: darkMode
      ? 'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue-400'
      : 'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue-700',
    studyInput: darkMode
      ? 'border-[#4A4A4A] bg-[#292929] text-[#E0E0E0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400'
      : 'border-[#BDBDBD] bg-[#FAFAFA] text-[#333333] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700',
    studyOverlayStyle: {
      backgroundColor: darkMode ? 'rgba(0, 0, 0, 0.64)' : 'rgba(15, 23, 42, 0.28)',
    },
    studyCheckbox: darkMode ? 'border-gray-500' : 'border-gray-400',
    studyPrimaryButton: darkMode
      ? 'cursor-pointer border border-transparent bg-blue-700 text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:border-gray-600 disabled:bg-gray-700 disabled:text-gray-300'
      : 'cursor-pointer border border-transparent bg-blue-600 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:border-gray-400 disabled:bg-gray-200 disabled:text-gray-700',
    studyGhostButton: darkMode
      ? 'cursor-pointer rounded-lg border border-gray-600 bg-gray-800 text-gray-100 hover:bg-gray-700 disabled:cursor-not-allowed disabled:border-gray-600 disabled:bg-gray-700 disabled:text-gray-300'
      : 'cursor-pointer rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:border-gray-400 disabled:bg-gray-200 disabled:text-gray-700',
    studySelected: darkMode
      ? 'border-blue-400 bg-[#1D2D4D] text-[#EAF2FF]'
      : 'border-blue-700 bg-blue-50 text-blue-950',
    studySuccess: darkMode
      ? 'border-green-600 bg-green-950/40 text-green-200'
      : 'border-green-700 bg-green-50 text-green-800',
    studyInfo: darkMode
      ? 'border-blue-600 bg-blue-950/40 text-blue-200'
      : 'border-blue-700 bg-blue-50 text-blue-800',
    studyDanger: darkMode
      ? 'border-red-600 bg-red-950/40 text-red-200'
      : 'border-red-700 bg-red-50 text-red-800',
    studyDisabled: darkMode
      ? 'disabled:cursor-not-allowed disabled:border-gray-600 disabled:bg-gray-700 disabled:text-gray-300'
      : 'disabled:cursor-not-allowed disabled:border-gray-400 disabled:bg-gray-200 disabled:text-gray-700',

    // Modal
    modalBg: darkMode ? 'bg-[#1C1C1C] border-[#262626]' : 'bg-[#F7F7F7] border-[#E0E0E0]',
    modalHeaderText: `${primaryText} text-xl sm:text-2xl font-bold font-serif`,
    modalSubheadText: `${secondaryText} text-sm mt-1.5`,
    modalContentText: `${primaryText} mt-4 mb-10`,
  };

  return theme;
}
