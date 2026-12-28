// @vitest-environment jsdom
import '@/test/setup-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EntryForm } from '@/components/entries/EntryForm';
import {
  CATEGORY_FIELDS,
  CATEGORY_LABELS,
  ENTRY_CATEGORIES,
  MAX_NOTES_LENGTH,
  MAX_TITLE_LENGTH,
  type EntryInput,
} from '@/types/entry';

const EMPTY: EntryInput = {
  category: 'movies',
  title: '',
  creatorOrVenue: '',
  date: '2026-11-08',
  rating: 0,
  notes: '',
};

function setup(props: Partial<React.ComponentProps<typeof EntryForm>> = {}) {
  const onSubmit = vi.fn();
  const user = userEvent.setup();
  render(
    <EntryForm initialValues={EMPTY} submitLabel="Save to Journal" onSubmit={onSubmit} {...props} />
  );
  return { onSubmit, user };
}

const submit = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Save to Journal' }));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('category selector', () => {
  it('offers every category, with the current one pressed', () => {
    setup();
    for (const category of ENTRY_CATEGORIES) {
      const button = screen.getByRole('button', { name: CATEGORY_LABELS[category] });
      expect(button).toHaveAttribute('aria-pressed', String(category === 'movies'));
    }
  });

  it.each(ENTRY_CATEGORIES)('choosing %s changes the labels of the form to fit it', async (category) => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: CATEGORY_LABELS[category] }));

    const fields = CATEGORY_FIELDS[category];
    expect(screen.getByLabelText(fields.titleLabel)).toHaveAttribute('placeholder', fields.titlePlaceholder);
    expect(screen.getByLabelText(fields.creatorLabel)).toHaveAttribute('placeholder', fields.creatorPlaceholder);
    expect(screen.getByLabelText(fields.dateLabel)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: CATEGORY_LABELS[category] })).toHaveAttribute('aria-pressed', 'true');
  });

  it('keeps what was typed when the category changes', async () => {
    const { user } = setup();
    type('Movie title', 'Dune');
    await user.click(screen.getByRole('button', { name: 'Books' }));
    expect(screen.getByLabelText('Book title')).toHaveValue('Dune');
  });
});

describe('validation', () => {
  it('an empty form shows the title and rating errors and sends nothing', async () => {
    const { user, onSubmit } = setup();
    await submit(user);
    expect(screen.getByText('Give this entry a title.')).toBeInTheDocument();
    expect(screen.getByText('Choose a rating from 1 to 5.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('a title made of spaces counts as empty', async () => {
    const { user, onSubmit } = setup({ initialValues: { ...EMPTY, rating: 3 } });
    type('Movie title', '    ');
    await submit(user);
    expect(screen.getByText('Give this entry a title.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('a cleared date shows an error', async () => {
    const { user, onSubmit } = setup({ initialValues: { ...EMPTY, title: 'Dune', rating: 3 } });
    type('Watched on', '');
    await submit(user);
    expect(screen.getByText('Pick a date.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('the title limit is 255 characters: 255 passes, 256 does not', async () => {
    const { user, onSubmit } = setup({ initialValues: { ...EMPTY, rating: 3 } });

    type('Movie title', 'x'.repeat(MAX_TITLE_LENGTH + 1));
    await submit(user);
    expect(screen.getByText(`Max ${MAX_TITLE_LENGTH} characters.`)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    type('Movie title', 'x'.repeat(MAX_TITLE_LENGTH));
    await submit(user);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('the notes limit is 2000 characters, and the counter follows the text', async () => {
    const { user, onSubmit } = setup({ initialValues: { ...EMPTY, title: 'Dune', rating: 3 } });
    expect(screen.getByText('0/2000')).toBeInTheDocument();

    type('Notes & reflections', 'abc');
    expect(screen.getByText('3/2000')).toBeInTheDocument();

    type('Notes & reflections', 'x'.repeat(MAX_NOTES_LENGTH + 1));
    await submit(user);
    expect(screen.getByText(`Max ${MAX_NOTES_LENGTH} characters.`)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('an error disappears as soon as the field is corrected', async () => {
    const { user } = setup();
    await submit(user);
    expect(screen.getByText('Give this entry a title.')).toBeInTheDocument();

    type('Movie title', 'Dune');
    expect(screen.queryByText('Give this entry a title.')).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: '4 stars' }));
    expect(screen.queryByText('Choose a rating from 1 to 5.')).not.toBeInTheDocument();
  });

  it('clearing the rating (clicking the same star twice) makes it invalid again', async () => {
    const { user, onSubmit } = setup({ initialValues: { ...EMPTY, title: 'Dune', rating: 4 } });
    await user.click(screen.getByRole('radio', { name: '4 stars' })); // clears it
    await submit(user);
    expect(screen.getByText('Choose a rating from 1 to 5.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('a non-integer rating (not reachable through the stars, but defended against) is invalid', async () => {
    const { user, onSubmit } = setup({ initialValues: { ...EMPTY, title: 'Dune', rating: 3.5 } });
    await submit(user);
    expect(screen.getByText('Choose a rating from 1 to 5.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('a year of more than 4 digits is not a valid date', async () => {
    const { user, onSubmit } = setup({ initialValues: { ...EMPTY, title: 'Dune', rating: 3 } });
    fireEvent.change(screen.getByLabelText('Watched on'), { target: { value: '20266-11-08' } });
    await submit(user);
    expect(screen.getByText('Enter a valid date (4-digit year).')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('a date that does not exist (e.g. a 31st of a 30-day month) is rejected', async () => {
    const { user, onSubmit } = setup({ initialValues: { ...EMPTY, title: 'Dune', rating: 3, date: '2026-11-31' } });
    await submit(user);
    expect(screen.getByText('Enter a valid date (4-digit year).')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('does not allow ASCII art in the notes', async () => {
    const { user, onSubmit } = setup({ initialValues: { ...EMPTY, title: 'Dune', rating: 3 } });
    type('Notes & reflections', '┌─────┐\n│ ♪♫♪ │\n└─────┘');
    await submit(user);
    expect(screen.getByText("ASCII art isn't allowed in notes.")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('notes with real text, including the occasional symbol or emoji, are fine', async () => {
    const { user, onSubmit } = setup({ initialValues: { ...EMPTY, title: 'Dune', rating: 3 } });
    type('Notes & reflections', 'Loved it 🎬 --- would recommend!');
    await submit(user);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('the notes length error takes priority over the ASCII art check', async () => {
    const { user, onSubmit } = setup({ initialValues: { ...EMPTY, title: 'Dune', rating: 3 } });
    type('Notes & reflections', '-'.repeat(MAX_NOTES_LENGTH + 1));
    await submit(user);
    expect(screen.getByText(`Max ${MAX_NOTES_LENGTH} characters.`)).toBeInTheDocument();
    expect(screen.queryByText("ASCII art isn't allowed in notes.")).not.toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('submitting', () => {
  it('sends the typed values, trimmed, in the shape the API layer expects', async () => {
    const { user, onSubmit } = setup();
    await user.click(screen.getByRole('button', { name: 'Books' }));
    type('Book title', '  Torto Arado  ');
    type('Author', '  Itamar Vieira Junior ');
    type('Finished on', '2026-11-20');
    type('Notes & reflections', '  Read it in three days.\nLoved it.  ');
    await user.click(screen.getByRole('radio', { name: '5 stars' }));

    await submit(user);

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      category: 'books',
      title: 'Torto Arado',
      creatorOrVenue: 'Itamar Vieira Junior',
      date: '2026-11-20',
      rating: 5,
      notes: 'Read it in three days.\nLoved it.',
    });
  });

  it('pressing Enter in the title field submits the form', async () => {
    const { user, onSubmit } = setup({ initialValues: { ...EMPTY, rating: 4 } });
    await user.type(screen.getByLabelText('Movie title'), 'Dune{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('blocks a second click while saving', () => {
    setup({ isSubmitting: true, onCancel: () => {} });
    expect(screen.getByRole('button', { name: 'Loading...' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  });
});

describe('edit mode', () => {
  const existing: EntryInput = {
    category: 'theaters',
    title: 'The Seagull',
    creatorOrVenue: 'SESC Pinheiros',
    date: '2026-11-08',
    rating: 5,
    notes: 'Great cast',
  };

  it('opens filled in with the entry', () => {
    setup({ initialValues: existing, submitLabel: 'Save changes' });
    expect(screen.getByLabelText('Play title')).toHaveValue('The Seagull');
    expect(screen.getByLabelText('Company or theater')).toHaveValue('SESC Pinheiros');
    expect(screen.getByLabelText('Attended on')).toHaveValue('2026-11-08');
    expect(screen.getByLabelText('Notes & reflections')).toHaveValue('Great cast');
    expect(screen.getByRole('radio', { name: '5 stars' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Theaters' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('submits only what changed, keeping the rest', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<EntryForm initialValues={existing} submitLabel="Save changes" onSubmit={onSubmit} />);
    type('Play title', 'Hamlet');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(onSubmit).toHaveBeenCalledWith({ ...existing, title: 'Hamlet' });
  });

  it('shows a Cancel button only when the page can cancel, and calls it', async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <EntryForm initialValues={existing} submitLabel="Save" onSubmit={() => {}} />
    );
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();

    rerender(<EntryForm initialValues={existing} submitLabel="Save" onSubmit={() => {}} onCancel={onCancel} />);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
