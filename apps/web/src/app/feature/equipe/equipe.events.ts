import { type } from '@ngrx/signals';
import { eventGroup } from '@ngrx/signals/events';

export const equipeEvents = eventGroup({ source: 'Équipe', events: { affiche: type<void>() } });

export const equipeApiEvents = eventGroup({ source: 'Équipe API', events: { adresseRecue: type<string>() } });
