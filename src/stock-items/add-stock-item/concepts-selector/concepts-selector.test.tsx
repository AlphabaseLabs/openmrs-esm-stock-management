import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ServiceConcept } from '../../../core/api/types/concept/ServiceConcept';
import ConceptsSelector from './concepts-selector.component';

const mockConcepts: Array<ServiceConcept> = [
  {
    uuid: 'concept-1',
    concept: { uuid: 'concept-1', display: 'Bandage' },
    conceptName: { uuid: 'concept-1-name', display: 'Bandage' },
    display: 'Bandage',
  },
  {
    uuid: 'concept-2',
    concept: { uuid: 'concept-2', display: 'Syringe' },
    conceptName: { uuid: 'concept-2-name', display: 'Syringe' },
    display: 'Syringe',
  },
];

function renderConceptsSelector({
  conceptToLookup = '',
  defaultConceptName,
  selectedConcept = null,
  isSearching = false,
  concepts = mockConcepts,
  handleSelectConcept = jest.fn(),
  setConceptToLookup = jest.fn(),
}: Partial<React.ComponentProps<typeof ConceptsSelector>> = {}) {
  render(
    <ConceptsSelector
      conceptToLookup={conceptToLookup}
      defaultConceptName={defaultConceptName}
      selectedConcept={selectedConcept}
      isSearching={isSearching}
      concepts={concepts}
      handleSelectConcept={handleSelectConcept}
      setConceptToLookup={setConceptToLookup}
    />,
  );

  return {
    handleSelectConcept,
    setConceptToLookup,
  };
}

describe('ConceptsSelector', () => {
  it('renders the search input with concepts', () => {
    renderConceptsSelector();

    expect(screen.getByText('Service Concept')).toBeInTheDocument();
    expect(screen.getByLabelText('Search')).toBeInTheDocument();
    expect(screen.getByText('Bandage')).toBeInTheDocument();
    expect(screen.getByText('Syringe')).toBeInTheDocument();
  });

  it('shows a loading indicator while searching', () => {
    renderConceptsSelector({ isSearching: true, concepts: [] });

    expect(screen.getByText('Loading data...')).toBeInTheDocument();
  });

  it('displays the default concept name when editing without a selected concept', () => {
    renderConceptsSelector({ defaultConceptName: 'Gloves' });

    expect(screen.getByLabelText('Search')).toHaveValue('Gloves');
  });

  it('calls handleSelectConcept when a concept is selected', async () => {
    const user = userEvent.setup();
    const { handleSelectConcept } = renderConceptsSelector();

    await user.click(screen.getByText('Syringe'));

    expect(handleSelectConcept).toHaveBeenCalledWith(mockConcepts[1]);
  });

  it('clears the selected concept when the user types a new search value', async () => {
    const handleSelectConcept = jest.fn();
    const setConceptToLookup = jest.fn();

    renderConceptsSelector({
      selectedConcept: mockConcepts[0],
      handleSelectConcept,
      setConceptToLookup,
    });

    const input = screen.getByLabelText('Search');
    fireEvent.change(input, { target: { value: 'Syr' } });

    expect(handleSelectConcept).toHaveBeenCalledWith(null);
    expect(setConceptToLookup).toHaveBeenCalledWith('Syr');
  });
});
