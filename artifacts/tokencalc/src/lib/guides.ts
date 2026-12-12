interface Guide {
  query: string;
  title: string;
  seoTitle: string;
  description: string;
  intro: string;
  date: string;
  sections: { title: string; paragraphs: string[]; code?: string }[];
  faq: [string, string][];
  links: [string, string][];
}

const files = import.meta.glob<Guide>("../content/guides/*.json", { eager: true, import: "default" });
export const guides = Object.entries(files).map(([path, guide]) => ({
  ...guide, slug: path.slice(path.lastIndexOf("/") + 1, -5),
})).sort((a, b) => b.date.localeCompare(a.date));
