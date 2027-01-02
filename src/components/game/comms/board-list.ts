export interface Board {
  slug: string;
  name: string;
  about: string;
}

interface BoardSection {
  title: string;
  boards: readonly Board[];
}

export const BOARD_SECTIONS: readonly BoardSection[] = [
  {
    title: "About the game",
    boards: [
      { slug: "announcements", name: "Announcements", about: "News about the game" },
      { slug: "game-help", name: "Game Help", about: "Ask when you are stuck" },
      { slug: "game-discussion", name: "Game Discussion", about: "Anything to do with Bureau 21" },
      { slug: "trading", name: "Trading", about: "Buy, sell and swap" },
      { slug: "suggestions", name: "Suggestions", about: "Ideas to make the game better" },
      { slug: "bugfix", name: "Bugs", about: "Something is broken" },
    ],
  },
  {
    title: "Everything else",
    boards: [
      { slug: "non-game", name: "Off Topic", about: "Anything that is not about Bureau 21" },
      { slug: "for-fun", name: "For Fun", about: "Jokes, riddles and rants" },
      { slug: "video-games", name: "Video Games", about: "Other games you play" },
      { slug: "entertainment", name: "Entertainment", about: "Movies, music, TV, comics and anime" },
      { slug: "tech", name: "Tech", about: "Computers, phones and software" },
      { slug: "foodies", name: "Food", about: "Cooking and eating" },
      { slug: "sports", name: "Sports", about: "Playing it and watching it" },
      { slug: "book-club", name: "Book Club", about: "Books, and things you wrote" },
    ],
  },
];

export function findBoard(slug: string): Board | undefined {
  return BOARD_SECTIONS.flatMap((section) => section.boards).find((board) => board.slug === slug);
}
