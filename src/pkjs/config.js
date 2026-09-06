module.exports = [
  {
    type: 'heading',
    defaultValue: 'Rain Radar Settings'
  },
  {
    type: 'section',
    items: [
      {
        type: 'heading',
        defaultValue: 'Location'
      },
      {
        type: 'toggle',
        messageKey: 'MANUAL_LOCATION',
        label: 'Use manual location',
        description: 'When disabled, Rain Radar uses your phone\'s location.',
        defaultValue: false
      },
      {
        type: 'input',
        messageKey: 'MANUAL_LATITUDE',
        label: 'Latitude',
        description: 'A number from -90 to 90.',
        defaultValue: '',
        attributes: {
          type: 'number',
          min: '-90',
          max: '90',
          step: 'any',
          placeholder: 'e.g. 54.623'
        }
      },
      {
        type: 'input',
        messageKey: 'MANUAL_LONGITUDE',
        label: 'Longitude',
        description: 'A number from -180 to 180.',
        defaultValue: '',
        attributes: {
          type: 'number',
          min: '-180',
          max: '180',
          step: 'any',
          placeholder: 'e.g. -1.302'
        }
      }
    ]
  },
  {
    type: 'section',
    items: [
      {
        type: 'heading',
        defaultValue: 'Controls'
      },
      {
        type: 'text',
        defaultValue: '<b>Up / Down:</b> Browse radar history.<br>' +
          '<b>Select:</b> Switch between Standard and Wide view.<br>' +
          '<b>Hold screen:</b> Lock or release the backlight.<br>' +
          '<b>Back:</b> Exit and restore automatic backlight control.<br><br>' +
          'Keeping the backlight on uses significantly more battery.'
      }
    ]
  },
  {
    type: 'submit',
    defaultValue: 'Save Settings'
  }
];
