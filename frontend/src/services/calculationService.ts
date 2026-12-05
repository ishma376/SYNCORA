
export function evaluateCalculation(expression: string): number {
    if (!expression.trim()) {
        throw new Error('Enter a calculation first.');
    }

    const tokens = expression.match(
        /\d+(?:\.\d+)?|[()+\-*/]|\s+|./g
    ) ?? [];

    const filteredTokens = tokens.filter(
        token => !/^\s+$/.test(token)
    );

    let position = 0;

    function current(): string | undefined {
        return filteredTokens[position];
    }

    function consume(): string {
        const token = current();

        if (token === undefined) {
            throw new Error('Incomplete expression.');
        }

        position++;
        return token;
    }

    function parseNumber(): number {
        const token = consume();

        if (token === '+') return parseNumber();
        if (token === '-') return -parseNumber();

        if (token === '(') {
            const value = parseExpression();

            if (consume() !== ')') {
                throw new Error('Missing closing parenthesis.');
            }

            return value;
        }

        if (!/^\d+(?:\.\d+)?$/.test(token)) {
            throw new Error('Invalid number or operator.');
        }

        return Number(token);
    }

    function parseTerm(): number {
        let value = parseNumber();

        while (current() === '*' || current() === '/') {
            const operator = consume();
            const next = parseNumber();

            if (operator === '*') {
                value *= next;
            } else {
                if (next === 0) {
                    throw new Error('Division by zero is not allowed.');
                }

                value /= next;
            }
        }

        return value;
    }

    function parseExpression(): number {
        let value = parseTerm();

        while (current() === '+' || current() === '-') {
            const operator = consume();
            const next = parseTerm();

            value = operator === '+'
                ? value + next
                : value - next;
        }

        return value;
    }

    const result = parseExpression();

    if (position !== filteredTokens.length) {
        throw new Error('Invalid calculation expression.');
    }

    if (!Number.isFinite(result)) {
        throw new Error('Calculation result is not valid.');
    }

    return result;
}
