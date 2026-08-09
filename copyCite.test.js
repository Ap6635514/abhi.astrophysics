import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';

const html = fs.readFileSync('index.html', 'utf8');
const match = html.match(/function copyCite\(btn, text\) \{[\s\S]*?\n\}/);
if (!match) throw new Error("copyCite not found");

const copyCiteSrc = `
return function(navigator, setTimeout) {
    ${match[0]}
    return copyCite;
};
`;

const copyCiteFactory = new Function(copyCiteSrc)();

test('copyCite functionality', async () => {
    let clipboardText = '';
    const mockNavigator = {
        clipboard: {
            writeText: async (text) => { clipboardText = text; }
        }
    };

    let timeoutCb = null;
    let timeoutDelay = null;
    const mockSetTimeout = (cb, delay) => {
        timeoutCb = cb;
        timeoutDelay = delay;
    };

    const copyCiteRef = copyCiteFactory(mockNavigator, mockSetTimeout);

    const classList = new Set();
    const btn = {
        textContent: 'Copy Citation',
        classList: {
            add: (c) => classList.add(c),
            remove: (c) => classList.delete(c)
        }
    };

    // run the function
    copyCiteRef(btn, 'some citation text');

    // Wait a tick for the Promise to resolve in the mocked writeText.
    await new Promise(r => setImmediate(r));

    assert.strictEqual(clipboardText, 'some citation text', 'Clipboard writeText should be called with correct text');
    assert.strictEqual(btn.textContent, '✓ Copied!', 'Button text should be updated');
    assert.ok(classList.has('copied'), 'Button should have "copied" class');
    assert.strictEqual(timeoutDelay, 2000, 'setTimeout should be called with 2000ms delay');

    // Simulate timeout executing
    timeoutCb();

    assert.strictEqual(btn.textContent, 'Copy Citation', 'Button text should be restored after timeout');
    assert.ok(!classList.has('copied'), 'Class "copied" should be removed after timeout');
});
