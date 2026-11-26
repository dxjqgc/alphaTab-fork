import { BrowserUiFacade } from '@coderline/alphatab/platform/javascript/BrowserUiFacade';
import { expect } from 'chai';

/**
 * `createSharedStyleElement` must act on the document it is handed (`root`), not on
 * the `document` of the realm the script runs in.
 *
 * Regression for the print popup of a host that drives it from the opener: the
 * container belongs to the popup document while `document` is the opener's. The
 * shared style (`.at-surface * { overflow: visible }`, …) landed in the opener's
 * head a second time, the popup never got it, every partial's `<svg>` fell back to
 * the UA default `overflow: hidden`, and the score title — which sticks out of its
 * partial's top edge by design — was printed/PDF'd with the top shaved off.
 */
class FakeElement {
    public id: string = '';
    public innerHTML: string = '';
    public readonly children: FakeElement[] = [];

    public constructor(public tagName: string) {}

    public appendChild(child: FakeElement): FakeElement {
        this.children.push(child);
        return child;
    }
}

/** Just enough of a `Document` for `createSharedStyleElement` (no DOM library in this test setup). */
class FakeDocument {
    public readonly head = new FakeElement('head');

    public createElement(tagName: string): FakeElement {
        return new FakeElement(tagName);
    }

    public getElementById(id: string): FakeElement | null {
        return this.head.children.find(child => child.id === id) ?? null;
    }

    public getElementsByTagName(name: string): { item(index: number): FakeElement | null } {
        expect(name).to.equal('head');
        return { item: index => (index === 0 ? this.head : null) };
    }

    public styles(): FakeElement[] {
        return this.head.children.filter(child => child.tagName === 'style');
    }

    public asDocument(): Document {
        return this as unknown as Document;
    }
}

describe('BrowserUiFacadeTests', () => {
    it('createSharedStyleElementAttachesToTheGivenRootDocument', () => {
        const opener = new FakeDocument();
        const popup = new FakeDocument();

        BrowserUiFacade.createSharedStyleElement(popup.asDocument());

        expect(popup.styles()).to.have.length(1);
        expect(opener.styles()).to.have.length(0);
        const style = popup.styles()[0]!;
        expect(style.id).to.equal('alphaTabStyleShared');
        // The rules the popup was missing: partials/svgs must not clip their overflow.
        expect(style.innerHTML).to.contain('.at-surface *');
        expect(style.innerHTML).to.contain('overflow: visible');
        expect(style.innerHTML).to.contain('.at-surface-svg text');
    });

    it('createSharedStyleElementIsIdempotentPerDocument', () => {
        const popup = new FakeDocument();

        BrowserUiFacade.createSharedStyleElement(popup.asDocument());
        BrowserUiFacade.createSharedStyleElement(popup.asDocument());

        expect(popup.styles()).to.have.length(1);
    });
});
