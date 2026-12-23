import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Recipe } from '../domain/types';
import { equipmentLabel } from '../lib/format';
import { nameList } from '../domain/picks';

/** A pre-rendered 3D food picture (scripts/render-food.mjs). Decorative: a name is always beside it. */
export function Pic({ dish, ingredient, eager }: { dish?: number; ingredient?: string; eager?: boolean }) {
  const file = dish != null ? `d-${dish}` : `i-${ingredient}`;
  return (
    <img
      key={file}
      src={`${import.meta.env.BASE_URL}food/${file}.webp`}
      alt=""
      width={288}
      height={288}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={(e) => e.currentTarget.classList.add('pic-off')}
    />
  );
}

export function Facts({ recipe, short }: { recipe: Recipe; short?: boolean }) {
  return (
    <div className="facts">
      <b>₹{recipe.costInr}</b>
      <span>{recipe.timeMinutes} min</span>
      {!short && <span>{recipe.equipment.map(equipmentLabel).join(' or ')}</span>}
    </div>
  );
}

export function Need({ missing }: { missing: string[] }) {
  return (
    <p className="need">
      {missing.length ? `Needs ${nameList(missing)}` : <span className="ok">You have everything</span>}
    </p>
  );
}

export function DishRow({
  recipe,
  missing,
  note,
  onClick,
}: {
  recipe: Recipe;
  missing?: string[];
  note?: ReactNode;
  onClick?: () => void;
}) {
  return (
    <Link className="dish" to={`/r/${recipe.slug}`} onClick={onClick}>
      <Pic dish={recipe.number} />
      <span>
        <h3>{recipe.title}</h3>
        <Facts recipe={recipe} />
        {missing && <Need missing={missing} />}
        {note && <p className="need">{note}</p>}
      </span>
    </Link>
  );
}

export function DishCard({ recipe }: { recipe: Recipe }) {
  return (
    <Link className="card" to={`/r/${recipe.slug}`}>
      <Pic dish={recipe.number} />
      <h3>{recipe.title}</h3>
      <Facts recipe={recipe} short />
    </Link>
  );
}
