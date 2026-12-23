import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RECIPES } from '../data/catalog';
import { CookMode } from '../routes/CookMode';
import { useCook } from '../state/cook';
import { useKitchen } from '../state/kitchen';
import { usePantry } from '../state/pantry';
import { Home } from '../routes/Home';
import { Improviser } from '../routes/Improviser';
import { Discover } from '../routes/Discover';
import { Profile } from '../routes/Profile';

describe('smoke — routes render without crashing', () => {
  it('Home counts the dishes as ingredients go in', () => {
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    );
    expect(screen.getByText(/what’s in your kitchen/i)).toBeInTheDocument();
    for (const name of ['Egg', 'Onion', 'Bread']) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
    }
    expect(usePantry.getState().items).toHaveLength(3);
    expect(screen.getByRole('link', { name: /see \d+ dish(es)? you can make/i })).toHaveAttribute('href', '/make');
  });

  it('Cooking walks every step, then logs the meal', () => {
    const recipe = RECIPES[0];
    render(
      <MemoryRouter initialEntries={[`/cook/${recipe.slug}`]}>
        <Routes>
          <Route path="/cook/:slug" element={<CookMode />} />
        </Routes>
      </MemoryRouter>,
    );
    for (let i = 1; i < recipe.steps.length; i++) fireEvent.click(screen.getByText('Done, next step'));
    fireEvent.click(screen.getByText('It’s ready'));
    expect(useCook.getState().recipeNumber).toBeNull();
    fireEvent.click(screen.getByText('Log this meal'));
    expect(useKitchen.getState().history[0]).toMatchObject({ recipeNumber: recipe.number, deliveryAvoided: true });
  });

  it('Improviser renders the ₹99 formula columns', () => {
    render(
      <MemoryRouter>
        <Improviser />
      </MemoryRouter>,
    );
    expect(screen.getByText('Base')).toBeInTheDocument();
    expect(screen.getByText('Protein')).toBeInTheDocument();
    expect(screen.getByText('Flavour')).toBeInTheDocument();
  });

  it('Discover lists recipes', () => {
    render(
      <MemoryRouter>
        <Discover />
      </MemoryRouter>,
    );
    expect(screen.getByText(/all 99 recipes/i)).toBeInTheDocument();
  });

  it('Profile renders, including the notifications section, without crashing', async () => {
    render(
      <MemoryRouter>
        <Profile />
      </MemoryRouter>,
    );
    expect(screen.getByText('Notifications')).toBeInTheDocument();
    // the notifications support check is async (spec §5 — never prompt synchronously);
    // wait for it to settle so its state update doesn't leak into the next test
    expect(await screen.findByText(/not supported in this browser/i)).toBeInTheDocument();
  });
});
