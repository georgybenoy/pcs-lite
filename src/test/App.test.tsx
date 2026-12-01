import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from '../App';
import { resetStorageDbForTests } from '../services/storage';

describe('PCS Lite UI flow', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await resetStorageDbForTests();
    indexedDB.deleteDatabase('pcs-lite-db');
  });

  it('renders the product gallery and filters by category', async () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { name: 'Product Catalog' })
    ).toBeInTheDocument();
    expect(screen.getByText('Classic Crewneck Tee')).toBeInTheDocument();
    expect(screen.getByText('Heavyweight Pullover Hoodie')).toBeInTheDocument();
    expect(screen.getByText('Organic Canvas Tote')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Hoodies/i }));

    expect(screen.getByText('Heavyweight Pullover Hoodie')).toBeInTheDocument();
    expect(screen.getByText('Zip-Up Fleece Hoodie')).toBeInTheDocument();
    expect(screen.queryByText('Classic Crewneck Tee')).not.toBeInTheDocument();
  });

  it('supports adding text, editing properties, layer management, undo/redo, and saving projects', async () => {
    render(<App />);

    const inspectButtons = screen.getAllByRole('button', {
      name: 'Inspect specs',
    });
    fireEvent.click(inspectButtons[0]!);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Classic Crewneck Tee' })
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Open Customization Workspace' })
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Add Elements' })
      ).toBeInTheDocument();
    });

    // Add two text layers
    fireEvent.click(screen.getByRole('button', { name: '+ Add text layer' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Add text layer' }));

    const layersList = screen.getByRole('list', { name: 'Design layers' });
    expect(within(layersList).getByText('Text 1')).toBeInTheDocument();
    expect(within(layersList).getByText('Text 2')).toBeInTheDocument();

    // Edit text content on selected Text 2 layer
    const textArea = screen.getByLabelText('Text content');
    fireEvent.change(textArea, { target: { value: 'Edition 02' } });
    expect((textArea as HTMLTextAreaElement).value).toBe('Edition 02');

    // Undo text edit
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect((screen.getByLabelText('Text content') as HTMLTextAreaElement).value).toBe(
      'Studio Text'
    );

    // Redo text edit
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect((screen.getByLabelText('Text content') as HTMLTextAreaElement).value).toBe(
      'Edition 02'
    );

    // Reorder Text 2 backward & toggle visibility
    fireEvent.click(
      screen.getByRole('button', { name: 'Move Text 2 backward' })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Hide Text 2' }));
    expect(
      screen.getByRole('button', { name: 'Show Text 2' })
    ).toBeInTheDocument();

    // Save project to IndexedDB
    fireEvent.click(
      screen.getByRole('button', { name: 'Save draft to browser' })
    );

    await waitFor(() => {
      expect(screen.getByText('Draft saved to IndexedDB.')).toBeInTheDocument();
    });

    // Navigate back to catalog and verify draft appears and restores layers
    fireEvent.click(screen.getByRole('button', { name: '← Catalog' }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Saved Browser Drafts' })
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/2 layers/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open' }));

    await waitFor(() => {
      const restoredList = screen.getByRole('list', { name: 'Design layers' });
      expect(within(restoredList).getByText('Text 1')).toBeInTheDocument();
      expect(within(restoredList).getByText('Text 2')).toBeInTheDocument();
    });
  });

  it('handles missing saved project ID in URL gracefully and supports keyboard arrow nudging', async () => {
    window.location.hash = '#/studio/classic-crew-tee?project=nonexistent-proj';
    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByText(/Saved project "nonexistent-proj" was not found/i)
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: '+ Add text layer' }));
    const canvas = screen.getByRole('img', {
      name: /Interactive customization canvas/i,
    });
    const beforeReadout = screen.getByText(/Pos \(/i).textContent;
    fireEvent.keyDown(canvas, { key: 'ArrowRight', shiftKey: true });
    const afterReadout = screen.getByText(/Pos \(/i).textContent;

    expect(afterReadout).not.toEqual(beforeReadout);
  });
});
