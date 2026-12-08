import glob
from html.parser import HTMLParser

VOID_TAGS = {
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img',
    'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
}


class MainText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip = 0
        self.in_main = False
        self.depth = 0
        self.chunks = []

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style', 'code', 'pre'):
            self.skip += 1
        if tag in VOID_TAGS:
            return
        cls = (dict(attrs).get('class') or '').split()
        if tag == 'main' or 'vp-doc' in cls:
            if not self.in_main:
                self.in_main = True
                self.depth = 1
            else:
                self.depth += 1
        elif self.in_main:
            self.depth += 1

    def handle_endtag(self, tag):
        if tag in ('script', 'style', 'code', 'pre') and self.skip > 0:
            self.skip -= 1
        if tag in VOID_TAGS:
            return
        if self.in_main:
            self.depth -= 1
            if self.depth <= 0:
                self.in_main = False

    def handle_data(self, data):
        if self.in_main and self.skip == 0:
            self.chunks.append(data)


def main():
    files = sorted(glob.glob('docs/.vitepress/dist/**/*.html', recursive=True))
    if not files:
        print('No built HTML files found under docs/.vitepress/dist/.')
        raise SystemExit(1)

    hits = []
    stuck = []
    for f in files:
        parser = MainText()
        with open(f, encoding='utf-8') as fh:
            parser.feed(fh.read())
        if parser.in_main:
            stuck.append(f)
        if '**' in ''.join(parser.chunks):
            hits.append(f)

    if stuck:
        print('MainText parser remained in_main at EOF in:', stuck)
        raise SystemExit(1)
    if hits:
        print('Unparsed ** found in:', hits)
        raise SystemExit(1)
    print(f'Zero unparsed ** in built HTML ({len(files)} file(s) checked).')


if __name__ == '__main__':
    main()
