import {
  CharacterTriggerSkillTrigger,
  getMaxCardPoint,
  isEnemy,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class ZhuiKongSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const playerId = (onEvent as { playerId?: string } | undefined)?.playerId;
    if (!playerId || !isEnemy(room, ai, playerId) || !ai.isInjured() || getMaxCardPoint(ai) < 8) {
      return undefined;
    }
    return triggerInvoke(ai, skill);
  }
}
