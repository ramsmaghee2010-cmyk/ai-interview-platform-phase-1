/** Key components (S8-01, S8-05, S8-06). */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  Banner, Button, Checkbox, ChipInput, Dialog, EmptyState, ErrorState, LevelMeter, NumberField,
  ProgressIndicator, RadioCardGroup, SelectField, Stepper, TextField,
} from '@/components/ui';

describe('Button', () => {
  it('is a real button and fires onClick', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
  it('loading disables and marks busy', () => {
    render(<Button loading>Save</Button>);
    const b = screen.getByRole('button', { name: /Save/ });
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute('aria-busy', 'true');
  });
});

describe('fields', () => {
  it('TextField wires label, hint and error accessibly', () => {
    render(<TextField label="Name" value="" onChange={() => {}} hint="Your name" error="Enter your name" required />);
    const input = screen.getByLabelText(/Name/);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-required', 'true');
    const described = input.getAttribute('aria-describedby')!.split(' ');
    expect(described).toHaveLength(2);
    for (const id of described) expect(document.getElementById(id)).toBeInTheDocument();
  });
  it('NumberField uses decimal text input', () => {
    render(<NumberField label="Years" value="" onChange={() => {}} />);
    expect(screen.getByLabelText('Years')).toHaveAttribute('inputmode', 'decimal');
  });
  it('SelectField reports changes', async () => {
    const onChange = vi.fn();
    render(<SelectField label="Role" value="" onChange={onChange} options={[{ value: 'a', label: 'A' }]} />);
    await userEvent.selectOptions(screen.getByLabelText('Role'), 'a');
    expect(onChange).toHaveBeenCalledWith('a');
  });
  it('Checkbox toggles', async () => {
    const onChange = vi.fn();
    render(<Checkbox label="I agree" checked={false} onChange={onChange} />);
    await userEvent.click(screen.getByLabelText('I agree'));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

function Chips() {
  const [v, setV] = useState<string[]>([]);
  return <ChipInput label="Skills" addLabel="Add skill" values={v} onChange={setV} max={2} maxLen={5} />;
}

describe('ChipInput', () => {
  it('adds with Enter, rejects duplicates, long entries and over-limit, and removes', async () => {
    render(<Chips />);
    const input = screen.getByLabelText('Skills');
    await userEvent.type(input, 'SQL{Enter}');
    expect(screen.getByRole('list', { name: /Skills, added/ })).toHaveTextContent('SQL');
    await userEvent.type(input, 'sql{Enter}');
    expect(screen.getByText(/already added/)).toBeInTheDocument();
    await userEvent.clear(input);
    await userEvent.type(input, 'toolong{Enter}');
    expect(screen.getByText(/5 characters or fewer/)).toBeInTheDocument();
    await userEvent.clear(input);
    await userEvent.type(input, 'Go{Enter}');
    await userEvent.type(input, 'Rust{Enter}');
    expect(screen.getByText(/up to 2/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove SQL' }));
    expect(screen.queryByText('SQL')).not.toBeInTheDocument();
  });
});

describe('RadioCardGroup', () => {
  it('selects, and disabled options cannot be chosen', async () => {
    const onChange = vi.fn();
    render(
      <RadioCardGroup legend="Mode" name="m" value="a" onChange={onChange} options={[
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B', disabled: true, badge: <span>Not available in this build</span> },
        { value: 'c', label: 'C' },
      ]} />,
    );
    const group = screen.getByRole('group', { name: 'Mode' });
    const b = within(group).getByRole('radio', { name: /^B/ });
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(screen.getByText('B'));
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByText('C'));
    expect(onChange).toHaveBeenCalledWith('c');
    expect(within(group).queryAllByRole('link')).toHaveLength(0);
  });
});

describe('feedback components', () => {
  it('Banner roles', () => {
    render(<><Banner tone="error">Bad</Banner><Banner tone="success">Good</Banner></>);
    expect(screen.getByRole('alert')).toHaveTextContent('Bad');
    expect(screen.getByRole('status')).toHaveTextContent('Good');
  });
  it('ErrorState offers retry; EmptyState has a heading', async () => {
    const retry = vi.fn();
    render(<><ErrorState message="Server down" onRetry={retry} /><EmptyState title="Nothing here" /></>);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Nothing here' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Server down');
  });
  it('LevelMeter exposes its value', () => {
    render(<LevelMeter value={0.5} label="Mic level" />);
    expect(screen.getByRole('meter', { name: 'Mic level' })).toHaveAttribute('aria-valuenow', '50');
  });
});

describe('Stepper and ProgressIndicator', () => {
  it('only steps with onSelect are interactive; current is marked', async () => {
    const onSelect = vi.fn();
    render(<Stepper label="Steps" steps={[
      { id: 'a', label: 'A', state: 'complete', onSelect },
      { id: 'b', label: 'B', state: 'current' },
      { id: 'c', label: 'C', state: 'upcoming' },
    ]} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('B');
    await userEvent.click(screen.getByRole('button', { name: /A/ }));
    expect(onSelect).toHaveBeenCalled();
  });
  it('later journey stages are non-interactive and say so', () => {
    render(<ProgressIndicator stages={[
      { id: 's', label: 'Set-up', status: 'current' },
      { id: 'i', label: 'Interview', status: 'unavailable' },
      { id: 'r', label: 'Report', status: 'unavailable' },
    ]} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getAllByText('Not available in this build')).toHaveLength(2);
  });
});

describe('Dialog', () => {
  it('opens as a modal, labelled, and restores focus on close', async () => {
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>Open</button>
          <Dialog open={open} onClose={() => setOpen(false)} title="Sure?" actions={<button onClick={() => setOpen(false)}>Cancel</button>}>Body</Dialog>
        </>
      );
    }
    render(<Host />);
    const opener = screen.getByRole('button', { name: 'Open' });
    await userEvent.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Sure?' });
    expect(dialog).toHaveAttribute('open');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(dialog).not.toHaveAttribute('open');
    expect(opener).toHaveFocus();
  });
});
