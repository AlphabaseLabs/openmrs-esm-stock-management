import React, { forwardRef, useMemo, useState } from 'react';
import classNames from 'classnames';
import { Button, ButtonSet, FormGroup, InlineLoading, Stack } from '@carbon/react';
import { Save } from '@carbon/react/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { type SubmitHandler, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  getCoreTranslation,
  restBaseUrl,
  showSnackbar,
  useDebounce,
  useLayoutType,
  useConfig,
} from '@openmrs/esm-framework';
import { createStockItem, updateStockItem, useConceptsSearch, createConcept } from '../../stock-items.resource';
import { expirationOptions, radioOptions, StockItemType } from './stock-item-details.resource';
import { handleMutate } from '../../../utils';
import { launchAddOrEditStockItemWorkspace } from '../../stock-item.utils';
import { createStockItemDetailsSchema, type StockItemFormData } from '../../validationSchema';
import { type StockItemDTO } from '../../../core/api/types/stockItem/StockItem';
import { type ServiceConcept } from '../../../core/api/types/concept/ServiceConcept';
import { type ConfigObject } from '../../../config-schema';
import ConceptsSelector from '../concepts-selector/concepts-selector.component';
import ControlledNumberInput from '../../../core/components/carbon/controlled-number-input.component';
import ControlledRadioButtonGroup from '../../../core/components/carbon/controlled-radio-button-group.component';
import ControlledTextInput from '../../../core/components/carbon/controlled-text-input.component';
import DispensingUnitSelector from '../dispensing-unit-selector/dispensing-unit-selector.component';
import DrugSelector from '../drug-selector/drug-selector.component';
import PreferredVendorSelector from '../preferred-vendor-selector/preferred-vendor-selector.component';
import StockItemCategorySelector from '../stock-item-category-selector/stock-item-category-selector.component';
import StockItemUnitsEdit from '../stock-item-units-edit/stock-item-units-edit.component';
import styles from '../../add-stock-item/add-stock-item.scss';

interface StockItemDetailsProps {
  stockItem?: StockItemDTO;
  handleTabChange: (index) => void;
  onCloseWorkspace?: () => void;
}

const StockItemDetails = forwardRef<never, StockItemDetailsProps>(
  ({ stockItem, handleTabChange, onCloseWorkspace }) => {
    const { t } = useTranslation();
    const isTablet = useLayoutType() === 'tablet';
    const config = useConfig<ConfigObject>();
    const [selectedConcept, setSelectedConcept] = useState<ServiceConcept | null>(null);
    const [conceptToLookup, setConceptToLookup] = useState('');
    const debouncedConceptToLookup = useDebounce(conceptToLookup, 500);
    const { isSearching, searchResults: concepts } = useConceptsSearch(debouncedConceptToLookup);

    // Default "Create new concept" from config
    const defaultCreateNewConcept = useMemo<ServiceConcept>(
      () => ({
        uuid: config.createNewConceptUUID,
        concept: {
          uuid: config.createNewConceptUUID,
          display: 'Create new concept',
        },
        conceptName: {
          uuid: config.createNewConceptUUID,
          display: 'Create new concept',
        },
        display: 'Create new concept',
      }),
      [config.createNewConceptUUID],
    );

    // Add default concept if no results found and user has typed something
    const conceptsToDisplay = useMemo(() => {
      if (!debouncedConceptToLookup || isSearching) return concepts;
      if (concepts && concepts.length > 0) return concepts;
      // No results found, show default "Create new concept"
      return [defaultCreateNewConcept];
    }, [concepts, debouncedConceptToLookup, isSearching, defaultCreateNewConcept]);

    const handleSelectConcept = (concept: ServiceConcept | null) => {
      setSelectedConcept(concept);
      setValue('conceptUuid', concept?.concept?.uuid ?? '');
      if (!concept || concept.concept.uuid !== config.createNewConceptUUID) {
        setValue('conceptName', '');
      }
      if (concept) {
        setConceptToLookup('');
      }
    };

    const { handleSubmit, setValue, control, formState, watch } = useForm<StockItemFormData>({
      defaultValues: stockItem ?? {},
      mode: 'all',
      resolver: zodResolver(createStockItemDetailsSchema(t)),
    });

    const { errors } = formState;

    const handleSave: SubmitHandler<StockItemFormData> = async (formValues) => {
      try {
        const finalFormValues = { ...formValues };

        if (isNewConcept) {
          if (!formValues.conceptName?.trim()) {
            showSnackbar({
              title: t('errorAddingStockItem', 'Error adding a stock Item'),
              kind: 'error',
              isLowContrast: true,
              subtitle: t('enterConceptName', 'Enter concept name'),
            });
            return;
          }

          const conceptResponse = await createConcept(formValues.conceptName);

          if (conceptResponse?.data?.uuid) {
            finalFormValues.conceptUuid = conceptResponse.data.uuid;
            delete finalFormValues.conceptName;
            showSnackbar({
              isLowContrast: true,
              title: t('conceptCreated', 'Concept created'),
              kind: 'success',
              subtitle: t('conceptCreatedSuccessfully', 'Concept "{{name}}" created successfully', {
                name: formValues.conceptName,
              }),
            });
          } else {
            throw new Error(t('errorCreatingConcept', 'Error creating concept'));
          }
        }

        const response = stockItem
          ? await updateStockItem(stockItem?.uuid, finalFormValues)
          : await createStockItem(finalFormValues);

        if (response?.data) {
          showSnackbar({
            isLowContrast: true,
            title: stockItem ? `${t('editStockItem', 'Edit stock item')}` : `${t('addStockItem', 'Add stock item')}`,
            kind: 'success',
            subtitle: stockItem
              ? `${t('stockItemEdited', 'Stock item edited successfully')}`
              : `${t('stockItemAdded', 'Stock item added successfully')}`,
          });
          if (!stockItem) {
            onCloseWorkspace?.();
            const item = response.data;
            item.isDrug = !!item.drugUuid;
            launchAddOrEditStockItemWorkspace(t, item);
          }
        }

        handleTabChange(1);
        handleMutate(`${restBaseUrl}/stockmanagement/stockitem`);
      } catch (e) {
        showSnackbar({
          title: stockItem
            ? t('errorEditingStockItem', 'Error editing a stock Item')
            : t('errorAddingStockItem', 'Error adding a stock Item'),
          kind: 'error',
          isLowContrast: true,
          subtitle: e?.responseBody?.error?.message || e?.message,
        });
      }
    };
    const [observableIsDrug, observableHasExpiration] = watch(['isDrug', 'hasExpiration']);
    const selectedItemType = useMemo<StockItemType | null>(() => {
      if (observableIsDrug === true) return StockItemType.PHARMACEUTICALS;
      else if (observableIsDrug === false) return StockItemType.NONE_PHARMACEUTICALS;
      return null;
    }, [observableIsDrug]);

    const isNewConcept = useMemo(() => {
      if (!selectedConcept) return false;
      return selectedConcept.concept?.uuid === config.createNewConceptUUID;
    }, [selectedConcept, config.createNewConceptUUID]);

    return (
      <form className={styles.formContainer}>
        <Stack className={styles.stack} gap={5}>
          {!stockItem && (
            <FormGroup
              className="clear-margin-bottom"
              legendText={t('itemType', 'Item type')}
              title={t('itemType', 'Item type')}
            >
              <ControlledRadioButtonGroup
                control={control}
                name="isDrug"
                controllerName="isDrug"
                legendText=""
                invalid={!!errors.isDrug}
                invalidText={errors.isDrug && errors?.isDrug?.message}
                options={radioOptions} // Pass radioOptions directly
              />
            </FormGroup>
          )}
          {selectedItemType === StockItemType.PHARMACEUTICALS ? (
            <DrugSelector
              name="drugUuid"
              controllerName="drugUuid"
              control={control}
              title={t('pleaseSpecify', 'Please specify')}
              placeholder={t('chooseADrug', 'Choose a drug')}
              initialDrugName={stockItem?.drugName ?? stockItem?.conceptName ?? undefined}
              readOnly={!!stockItem}
              invalid={!!errors.drugUuid}
              invalidText={errors.drugUuid && errors?.drugUuid?.message}
            />
          ) : selectedItemType === StockItemType.NONE_PHARMACEUTICALS ? (
            <ConceptsSelector
              selectedConcept={selectedConcept}
              setConceptToLookup={setConceptToLookup}
              conceptToLookup={conceptToLookup}
              defaultConceptName={stockItem?.conceptName ?? undefined}
              isSearching={isSearching}
              concepts={conceptsToDisplay}
              handleSelectConcept={handleSelectConcept}
            />
          ) : null}
          {selectedItemType === StockItemType.NONE_PHARMACEUTICALS && isNewConcept && (
            <ControlledTextInput
              id="conceptName"
              name="conceptName"
              control={control}
              controllerName="conceptName"
              maxLength={255}
              size={'md'}
              value={`${stockItem?.conceptName ?? ''}`}
              labelText={t('conceptName', 'Concept Name') + ':'}
              placeholder={t('enterConceptName', 'Enter concept name')}
              invalid={!!errors.conceptName}
              invalidText={errors.conceptName && errors?.conceptName?.message}
            />
          )}
          <ControlledTextInput
            id="commonName"
            name="commonName"
            control={control}
            controllerName="commonName"
            maxLength={255}
            size={'md'}
            value={`${stockItem?.commonName ?? ''}`}
            labelText={t('commonName', 'Common name') + ':'}
            invalid={!!errors.commonName}
            invalidText={errors.commonName && errors?.commonName?.message}
          />
          <ControlledTextInput
            id="acronym"
            maxLength={255}
            name="acronym"
            control={control}
            controllerName="acronym"
            size={'md'}
            labelText={t('abbreviation', 'Abbreviation') + ':'}
            invalid={!!errors.acronym}
            invalidText={errors.acronym && errors?.acronym?.message}
          />
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              justifyContent: 'center',
            }}
          >
            <FormGroup
              className="clear-margin-bottom"
              legendText={t('hasExpiration', 'Does the item expire?')}
              title={t('hasExpiration', 'Does the item expire?')}
            >
              <ControlledRadioButtonGroup
                name="hasExpiration"
                controllerName="hasExpiration"
                control={control}
                legendText=""
                invalid={!!errors.hasExpiration}
                invalidText={errors.hasExpiration && errors?.hasExpiration?.message}
                options={expirationOptions} // Pass expirationOptions directly
              />
            </FormGroup>

            {observableHasExpiration && (
              <FormGroup className="clear-margin-bottom" legendText={t('expirationNotice', 'Expiration Notice (days)')}>
                <ControlledNumberInput
                  id="expiryNotice"
                  name="expiryNotice"
                  control={control}
                  controllerName="expiryNotice"
                  min={0}
                  hideSteppers
                  size="md"
                  allowEmpty
                  label=""
                  invalid={!!errors.expiryNotice}
                  invalidText={errors.expiryNotice && errors?.expiryNotice?.message}
                />
              </FormGroup>
            )}
          </div>
          <PreferredVendorSelector
            name="preferredVendorUuid"
            controllerName="preferredVendorUuid"
            control={control}
            title={t('whoIsThePreferredVendor', 'Who is the preferred vendor?')}
            placeholder={t('chooseVendor', 'Choose vendor')}
            invalid={!!errors.preferredVendorUuid}
            invalidText={errors.preferredVendorUuid && errors?.preferredVendorUuid?.message}
          />
          <StockItemCategorySelector
            name="categoryUuid"
            controllerName="categoryUuid"
            control={control}
            itemType={
              selectedItemType === StockItemType.PHARMACEUTICALS
                ? 'Drugs'
                : selectedItemType === StockItemType.NONE_PHARMACEUTICALS
                ? 'Non Drugs'
                : undefined
            }
            title={t('category', 'Category') + ':'}
            placeholder={t('chooseACategory', 'Choose a category')}
            invalid={!!errors.categoryUuid}
            invalidText={errors.categoryUuid && errors?.categoryUuid?.message}
          />
          {observableIsDrug && (
            <DispensingUnitSelector
              name="dispensingUnitUuid"
              controllerName="dispensingUnitUuid"
              control={control}
              title={t('dispensingUnit', 'Dispensing unit') + ':'}
              placeholder={t('dispensingUnitHolder', 'Choose a dispensing unit')}
              invalid={!!errors.dispensingUnitUuid}
              invalidText={errors.dispensingUnitUuid && errors?.dispensingUnitUuid?.message}
            />
          )}
          {observableIsDrug && stockItem && (
            <StockItemUnitsEdit control={control} formState={formState} stockItemUuid={stockItem?.uuid} />
          )}
        </Stack>
        <ButtonSet
          className={classNames(styles.buttonSet, {
            [styles.tablet]: isTablet,
            [styles.desktop]: !isTablet,
          })}
        >
          <Button kind="secondary" onClick={onCloseWorkspace} className={styles.button}>
            {getCoreTranslation('cancel')}
          </Button>
          <Button
            className={styles.button}
            kind="primary"
            name="save"
            onClick={handleSubmit(handleSave)}
            renderIcon={Save}
            type="button"
          >
            {formState.isSubmitting ? <InlineLoading /> : getCoreTranslation('save')}
          </Button>
        </ButtonSet>
      </form>
    );
  },
);

export default StockItemDetails;
