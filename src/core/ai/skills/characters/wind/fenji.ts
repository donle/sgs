import {
  CharacterTriggerSkillTrigger,
  isFriendly,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class FenJiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { toId?: string; fromId?: string } | undefined;
    const playerId = event?.toId || event?.fromId;
    if (!playerId || ai.Hp <= 1) {
      return undefined;
    }
    return isFriendly(room, ai, playerId) ? triggerInvoke(ai, skill) : undefined;
  }
}
