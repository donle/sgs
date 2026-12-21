import {
  CharacterTriggerSkillTrigger,
  handCount,
  isEnemy,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class WangXiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { fromId?: string; toId?: string } | undefined;
    if (!event) {
      return undefined;
    }
    const otherId = event.fromId === ai.Id ? event.toId : event.fromId;
    if (!otherId || otherId === ai.Id) {
      return undefined;
    }
    if (!isEnemy(room, ai, otherId) || handCount(ai) <= handCount(room.getPlayerById(otherId))) {
      return triggerInvoke(ai, skill);
    }
    return undefined;
  }
}
