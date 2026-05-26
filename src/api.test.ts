import { describe, expect, it } from 'vitest';
import { pageFromResponse } from './api';

describe('pageFromResponse', () => {
  it('uses server pagination when present', () => {
    const page = pageFromResponse([{ id: 'a' }], { totalItems: 20, page: 2, pageSize: 1 });
    expect(page.totalItems).toBe(20);
    expect(page.page).toBe(2);
    expect(page.pageSize).toBe(1);
  });

  it('falls back to the item count', () => {
    const page = pageFromResponse([{ id: 'a' }, { id: 'b' }]);
    expect(page.totalItems).toBe(2);
    expect(page.page).toBe(1);
  });
});

