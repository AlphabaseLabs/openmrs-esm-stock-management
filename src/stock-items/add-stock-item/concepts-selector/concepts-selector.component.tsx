import React, { type ChangeEvent, type KeyboardEvent } from 'react';
import styles from './service-form.scss';
import { useTranslation } from 'react-i18next';
import { FormGroup, Search, InlineLoading } from '@carbon/react';
import { ResponsiveWrapper } from '@openmrs/esm-framework';
import { type ServiceConcept } from '../../../core/api/types/concept/ServiceConcept';

type ConceptsSelectorProps = {
  setConceptToLookup: (value: string) => void;
  conceptToLookup: string;
  selectedConcept: ServiceConcept | null;
  handleSelectConcept: (concept: ServiceConcept | null) => void;
  isSearching: boolean;
  concepts: Array<ServiceConcept>;
  defaultConceptName?: string;
};

const ConceptsSelector: React.FC<ConceptsSelectorProps> = ({
  selectedConcept,
  setConceptToLookup,
  conceptToLookup,
  defaultConceptName,
  isSearching,
  concepts,
  handleSelectConcept,
}) => {
  const { t } = useTranslation();

  const handleSearchChange = (e: ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (selectedConcept && value !== selectedConcept.concept.display) {
      handleSelectConcept(null);
    }
    setConceptToLookup(value);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>, concept: ServiceConcept) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelectConcept(concept);
    }
  };

  return (
    <FormGroup className={styles.formGroupWithConcept} legendText={t('serviceConcept', 'Service Concept')}>
      <ResponsiveWrapper>
        <Search
          placeholder={t('searchForConcept', 'Search for concept')}
          labelText={t('search', 'Search')}
          closeButtonLabelText={t('clear', 'Clear')}
          onChange={handleSearchChange}
          value={selectedConcept?.concept?.display ?? (conceptToLookup || defaultConceptName || '')}
        />
      </ResponsiveWrapper>
      {isSearching && (
        <div className={styles.searchResults}>
          <InlineLoading status="active" iconDescription="Loading" description="Loading data..." />
        </div>
      )}
      {concepts && concepts.length > 0 && !isSearching && (
        <div className={styles.searchResults}>
          {concepts.map((concept) => (
            <div
              role="button"
              tabIndex={0}
              onClick={() => handleSelectConcept(concept)}
              onKeyDown={(e) => handleKeyDown(e, concept)}
              key={concept.concept.uuid}
              className={styles.searchItem}
            >
              {concept.concept.display}
            </div>
          ))}
        </div>
      )}
    </FormGroup>
  );
};

export default ConceptsSelector;
