// All the places for the chat on a page, also those in a part of it that is hidden, such as a closed tab.

export interface Place {
  /** Whether it is on the page at all. */
  isConnected: boolean;
  isShown: () => boolean;
  /** Goes there, and puts the focus into the chat. */
  open: () => void;
  ask: (question: string) => void;
}

export interface Places {
  /** This one is on the page now, or no longer. */
  note: (place: Place) => void;
  /** The one that the visitor can see. */
  shown: () => Place | undefined;
}

export function createPlaces(): Places {
  const places = new Set<Place>();
  return {
    note(place) {
      if (place.isConnected) {
        places.add(place);
      } else {
        places.delete(place);
      }
    },
    shown: () => [...places].find((place) => place.isShown()),
  };
}
