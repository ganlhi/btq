// Groups of rated ships used by the weather restrictions (C.3.2) and falling-mast casualties (Z.2.4).

export const SHIPS_OF_THE_LINE = ['1st rate', '2nd rate', '3rd rate'];
export const LESSER_RATES = ['4th rate', 'Large frigate / razee', '5th rate', '6th rate'];

export const isRated = (className) => SHIPS_OF_THE_LINE.includes(className) || LESSER_RATES.includes(className);
