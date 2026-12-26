import { ComponentSchemaDef } from '../types/generator';
export { MAMF_DEFAULT_PRESET } from './scaffolds/shared';
import { getCardScaffold } from './scaffolds/card';
import { getAccordionScaffold } from './scaffolds/accordion';
import { getBadgeScaffold } from './scaffolds/badge';
import { getButtonScaffold } from './scaffolds/button';
import { getAlertScaffold } from './scaffolds/alert';
import { getFieldScaffold } from './scaffolds/field';
import { getInputScaffold } from './scaffolds/input';
import { getSwitchScaffold } from './scaffolds/switch';
import { getAlertDialogScaffold } from './scaffolds/alertDialog';
import { getAspectRatioScaffold } from './scaffolds/aspectRatio';
import { getAvatarScaffold } from './scaffolds/avatar';
import { getAttachmentScaffold } from './scaffolds/attachment';
import { getBreadcrumbScaffold } from './scaffolds/breadcrumb';

export { getCardScaffold } from './scaffolds/card';
export { getAccordionScaffold } from './scaffolds/accordion';
export { getBadgeScaffold } from './scaffolds/badge';
export { getButtonScaffold } from './scaffolds/button';
export { getAlertScaffold } from './scaffolds/alert';
export { getFieldScaffold } from './scaffolds/field';
export { getInputScaffold } from './scaffolds/input';
export { getSwitchScaffold } from './scaffolds/switch';
export { getAlertDialogScaffold } from './scaffolds/alertDialog';
export { getAspectRatioScaffold } from './scaffolds/aspectRatio';
export { getAvatarScaffold } from './scaffolds/avatar';
export { getAttachmentScaffold } from './scaffolds/attachment';
export { getBreadcrumbScaffold } from './scaffolds/breadcrumb';

export const SCAFFOLDER_PRESETS: Record<string, () => ComponentSchemaDef> = {
  Card: () => getCardScaffold('Card'),
  Accordion: () => getAccordionScaffold('Accordion'),
  Badge: () => getBadgeScaffold('Badge'),
  Button: () => getButtonScaffold('Button'),
  Alert: () => getAlertScaffold('Alert'),
  Field: () => getFieldScaffold('Field'),
  Input: () => getInputScaffold('Input'),
  Switch: () => getSwitchScaffold('Switch'),
  AlertDialog: () => getAlertDialogScaffold('AlertDialog'),
  AspectRatio: () => getAspectRatioScaffold('AspectRatio'),
  Avatar: () => getAvatarScaffold('Avatar'),
  Attachment: () => getAttachmentScaffold('Attachment'),
  Breadcrumb: () => getBreadcrumbScaffold('Breadcrumb'),
};
