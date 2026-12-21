import {
  CharacterTriggerSkillTrigger,
  getCardName,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class DanLaoSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { byCardId?: string | number } | undefined;
    if (event?.byCardId !== undefined && ['taoyuanjieyi', 'wugufengdeng'].includes(getCardName(event.byCardId))) {
      return undefined;
    }
    return triggerInvoke(ai, skill);
  }
}
