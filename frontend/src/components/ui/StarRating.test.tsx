// @vitest-environment jsdom
import '@/test/setup-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { StarRating } from '@/components/ui/StarRating';

describe('StarRating (read only)', () => {
  it.each([0, 1, 3, 5])('describes a rating of %s for screen readers', (value) => {
    render(<StarRating value={value} />);
    expect(screen.getByRole('img', { name: `Rating: ${value} out of 5 stars` })).toBeInTheDocument();
  });

  it('has nothing to click', () => {
    render(<StarRating value={3} />);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('paints exactly `value` stars', () => {
    const { container } = render(<StarRating value={3} />);
    const stars = container.querySelectorAll('span[aria-hidden]');
    expect(stars).toHaveLength(5);
    expect([...stars].filter((s) => s.className.includes('text-accent'))).toHaveLength(3);
  });
});

describe('StarRating (interactive)', () => {
  it('is a labelled group of five radio buttons', () => {
    render(<StarRating value={0} onChange={() => {}} label="Rating" />);
    expect(screen.getByRole('radiogroup', { name: 'Rating' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByRole('radio', { name: '1 star' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '5 stars' })).toBeInTheDocument();
  });

  it('checks only the chosen star', () => {
    render(<StarRating value={4} onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: '4 stars' })).toBeChecked();
    expect(screen.getByRole('radio', { name: '3 stars' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: '5 stars' })).not.toBeChecked();
  });

  it('has nothing checked while no rating was chosen (value 0)', () => {
    render(<StarRating value={0} onChange={() => {}} />);
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
  });

  it('reports the star that was clicked', async () => {
    const onChange = vi.fn();
    render(<StarRating value={0} onChange={onChange} />);
    await userEvent.setup().click(screen.getByRole('radio', { name: '4 stars' }));
    expect(onChange).toHaveBeenCalledWith(4);
  });

  it('clicking the star that is already chosen clears the rating (0)', async () => {
    const onChange = vi.fn();
    render(<StarRating value={4} onChange={onChange} />);
    await userEvent.setup().click(screen.getByRole('radio', { name: '4 stars' }));
    expect(onChange).toHaveBeenCalledWith(0);
  });

  it('can be changed to a lower or higher star', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<StarRating value={3} onChange={onChange} />);
    await user.click(screen.getByRole('radio', { name: '1 star' }));
    await user.click(screen.getByRole('radio', { name: '5 stars' }));
    expect(onChange.mock.calls).toEqual([[1], [5]]);
  });

  it('shows the error message', () => {
    render(<StarRating value={0} onChange={() => {}} error="Choose a rating from 1 to 5." />);
    expect(screen.getByText('Choose a rating from 1 to 5.')).toBeInTheDocument();
  });

  it('can be reached and chosen with the keyboard', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<StarRating value={0} onChange={onChange} />);
    await user.tab();
    expect(screen.getByRole('radio', { name: '1 star' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith(1);
  });
});
