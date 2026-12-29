import { PMPlugin, PMPluginKey, PMEditorState, PMTransaction, PMNode, PMDecoration, PMDecorationSet, PMResolvedPos } from '../../../pm/pm-guard';
import { TABLE_ACTIVE_CELL_META_KEY } from '../../table/table-constants';

export interface PlaceholderContextModel {
    nodeType: string;
}

export interface PlaceholderPluginOptionsModel {
    placeholder: string | ((context: PlaceholderContext) => string) | null;
    emptyNodeClass: string | ((context: PlaceholderContext) => string);
    emptyEditorClass: string;
    dataAttribute: string;
    showOnlyCurrent: boolean;
    showOnlyWhenEditable: boolean;
    includeChildren?: boolean;
    readOnly?: boolean;
    showOnlyWhenEditorEmpty?: boolean;
}

