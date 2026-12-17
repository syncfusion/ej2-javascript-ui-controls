import { PropertyGroup } from '../types/component-properties';

/** @private */
const config: { groups: PropertyGroup[] } =
{
    'groups': [
        {
            'name': 'Properties',
            'properties': [
                {
                    'key': 'name',
                    'label': 'title',
                    'type': 'text',
                    'default': 'Untitled Form'
                },
                {
                    'key': 'width',
                    'label': 'width',
                    'type': 'text',
                    'default': '500px'
                }
            ]
        },
        {
            'name': 'Layout',
            'properties': [
                {
                    'key': 'hideLabel',
                    'label': 'hideLabel',
                    'type': 'switch',
                    'default': false,
                    'description': 'hideLabelDescription'
                },
                {
                    'key': 'size',
                    'label': 'size',
                    'type': 'dropdown',
                    'default': 'Default',
                    'options': [
                        'default',
                        'small',
                        'bigger'
                    ],
                    'description': 'sizeDescription'
                },
                {
                    'key': 'floatLabelType',
                    'label': 'floatLabelType',
                    'type': 'dropdown',
                    'default': 'Never',
                    'options': [
                        'never',
                        'always'
                    ],
                    'description': 'floatLabelTypeDescription'
                }
            ]
        },
        {
            'name': 'Validation',
            'properties': [
                {
                    'key': 'validationMode',
                    'label': 'mode',
                    'type': 'dropdown',
                    'default': 'description',
                    'options': ['description', 'tooltip']
                },
                {
                    'key': 'descriptionPosition',
                    'label': 'descriptionPosition',
                    'type': 'dropdown',
                    'default': 'bottom',
                    'options': ['bottom', 'top']
                },
                {
                    'key': 'tooltipPosition',
                    'label': 'tooltipPosition',
                    'type': 'dropdown',
                    'default': 'BottomLeft',
                    'options': [
                        'TopLeft',
                        'TopCenter',
                        'TopRight',
                        'BottomLeft',
                        'BottomCenter',
                        'BottomRight',
                        'LeftTop',
                        'LeftCenter',
                        'LeftBottom',
                        'RightTop',
                        'RightCenter',
                        'RightBottom'
                    ]
                }
            ]
        },
        {
            'name': 'Page',
            'properties': [
                {
                    'key': 'showProgressbar',
                    'label': 'showProgressbar',
                    'type': 'switch',
                    'default': false
                },
                {
                    'key': 'progressbarPosition',
                    'label': 'progressbarPosition',
                    'type': 'dropdown',
                    'default': 'Top',
                    'options': [
                        'top',
                        'bottom'
                    ]
                },
                {
                    'key': 'showThankYouPage',
                    'label': 'showThankYouPage',
                    'type': 'switch',
                    'default': false
                },
                {
                    'key': 'thankYouPageContent',
                    'label': 'thankYouPageContent',
                    'type': 'html',
                    'default': '<h2 style=\'text-align: center;\'>Thank you for completing the Form</h2>'
                },
                {
                    'key': 'showRestartButton',
                    'label': 'showRestartButton',
                    'type': 'switch',
                    'default': false
                },
                {
                    'key': 'restartButton',
                    'label': 'restartButton',
                    'type': 'buttonGroup',
                    'allowAdd': false,
                    'showButtonType': false,
                    'showActionColumn': false,
                    'default': [
                        {
                            'label': 'Restart form',
                            'style': 'primary'
                        }
                    ]
                }
            ]
        }
    ]
};
export default config;
