import { desktopProjects, detailPages } from './digitalDesktopTexture';

test.each(desktopProjects)('$title keeps complete sentences, images and destinations together', project => {
    const pages = detailPages(project);
    expect(pages.map(page => page.text).join(' ')).toBe(project.description);
    pages.forEach(page => expect(page.text).toMatch(/[.!?]$/));
    expect(pages.filter(page => page.asset).map(page => page.asset)).toEqual(project.assets);
    expect(pages[pages.length - 1].links).toEqual(project.links);
    expect(pages).toHaveLength(project.assets.length ? 2 : 1);
});
