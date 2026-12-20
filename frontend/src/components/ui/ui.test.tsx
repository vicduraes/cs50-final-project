// @vitest-environment jsdom
import '@/test/setup-dom';
import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Badge, Button, Input, Textarea } from '@/components/ui';
import { CATEGORY_STYLE } from '@/lib/category-style';
import { ENTRY_CATEGORIES } from '@/types/entry';

describe('Button', () => {
  it('renders its children and forwards the ref and native attributes', () => {
    const ref = createRef<HTMLButtonElement>();
    render(<Button ref={ref} type="submit">Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(ref.current).toBe(button);
    expect(button).toHaveAttribute('type', 'submit');
  });

  it('shows "Loading..." instead of the label and is disabled while loading', () => {
    render(<Button isLoading>Save</Button>);
    const button = screen.getByRole('button', { name: 'Loading...' });
    expect(button).toBeDisabled();
    expect(screen.queryByText('Save')).not.toBeInTheDocument();
  });

  it('does not fire onClick when disabled or loading', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<Button disabled onClick={onClick}>Go</Button>);
    await user.click(screen.getByRole('button'));
    rerender(<Button isLoading onClick={onClick}>Go</Button>);
    await user.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('fires onClick when enabled', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Go' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('the danger variant is visibly different from the primary one', () => {
    render(<><Button variant="danger">Delete</Button><Button>Save</Button></>);
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass('bg-red-600');
    expect(screen.getByRole('button', { name: 'Save' })).not.toHaveClass('bg-red-600');
  });
});

describe('Input', () => {
  it('connects the label to the field', () => {
    render(<Input label="Movie title" placeholder="e.g., Dune" />);
    expect(screen.getByLabelText('Movie title')).toHaveAttribute('placeholder', 'e.g., Dune');
  });

  it('keeps two inputs separate (each gets its own id)', () => {
    render(<><Input label="First" /><Input label="Second" /></>);
    expect(screen.getByLabelText('First').id).not.toBe(screen.getByLabelText('Second').id);
  });

  it('respects an id given by the caller', () => {
    render(<Input label="Title" id="custom" />);
    expect(screen.getByLabelText('Title')).toHaveAttribute('id', 'custom');
  });

  it('shows the error text', () => {
    render(<Input label="Title" error="Give this entry a title." />);
    expect(screen.getByText('Give this entry a title.')).toBeInTheDocument();
  });

  it('works as a controlled field', async () => {
    const onChange = vi.fn();
    render(<Input label="Title" value="" onChange={onChange} />);
    await userEvent.setup().type(screen.getByLabelText('Title'), 'ab');
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});

describe('Textarea', () => {
  it('connects the label, and shows the hint and the error', () => {
    render(<Textarea label="Notes" hint="12/2000" error="Max 2000 characters." />);
    expect(screen.getByLabelText('Notes')).toBeInTheDocument();
    expect(screen.getByText('12/2000')).toBeInTheDocument();
    expect(screen.getByText('Max 2000 characters.')).toBeInTheDocument();
  });

  it('keeps two textareas separate', () => {
    render(<><Textarea label="A" /><Textarea label="B" /></>);
    expect(screen.getByLabelText('A').id).not.toBe(screen.getByLabelText('B').id);
  });
});

describe('Badge', () => {
  it.each(ENTRY_CATEGORIES)('the %s variant uses that category\'s colors', (category) => {
    render(<Badge variant={category}>label</Badge>);
    for (const cls of CATEGORY_STYLE[category].badge.split(' ')) {
      expect(screen.getByText('label')).toHaveClass(cls);
    }
  });

  it('has a default and an accent look, and merges a custom class', () => {
    render(<><Badge>plain</Badge><Badge variant="accent" className="extra">hot</Badge></>);
    expect(screen.getByText('plain')).toHaveClass('bg-paper-subtle');
    expect(screen.getByText('hot')).toHaveClass('bg-accent-soft', 'extra');
  });
});
