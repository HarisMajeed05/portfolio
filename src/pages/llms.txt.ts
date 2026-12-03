import { ME, SITE, EXPERIENCE, PROJECTS, RESUMES } from "../data";

// plain text summary for AI assistants, built from the same data as the pages
export function GET() {
  const lines = [
    `# ${ME.name}`,
    "",
    `> ${ME.description}`,
    "",
    "## Contact",
    `- Email: ${ME.email}`,
    `- GitHub: ${ME.github}`,
    `- LinkedIn: ${ME.linkedin}`,
    `- Open to: ${ME.open}`,
    "",
    "## Resumes",
    ...RESUMES.map((r) => `- [${r.label}](${SITE}/resumes/${r.file})`),
    "",
    "## Experience",
    ...EXPERIENCE.map((e) => `- ${e.role}, ${e.org} (${e.when}): ${e.points[0]}`),
    "",
    "## Projects",
    ...PROJECTS.map((p) => `- [${p.title}](${SITE}/work/${p.slug}/): ${p.brief}`),
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
