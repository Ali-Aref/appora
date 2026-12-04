import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button, Field, Input, Panel, PanelBody, PanelTitle } from '@appora/ui';

describe('design system components', () => {
  it('renders a primary button with accessible loading state', () => {
    render(<Button loading>Saving</Button>);
    const button = screen.getByRole('button', { name: /saving/i });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('announces validation errors', () => {
    render(
      <Field label="Workspace slug" htmlFor="slug" error="Slug is invalid">
        <Input id="slug" aria-invalid="true" />
      </Field>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Slug is invalid');
    expect(screen.getByLabelText('Workspace slug')).toHaveAttribute('aria-invalid', 'true');
  });

  it('renders panel content with a heading', () => {
    render(
      <Panel>
        <PanelBody>
          <PanelTitle>Release checklist</PanelTitle>
        </PanelBody>
      </Panel>,
    );
    expect(screen.getByRole('heading', { name: 'Release checklist' })).toBeInTheDocument();
  });
});
