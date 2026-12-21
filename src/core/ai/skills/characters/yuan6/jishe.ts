import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getMaxCardHoldSafe,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class JiSheSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    if (handCount(ai) > getMaxCardHoldSafe(room, ai) - 2) {
      return undefined;
    }
    return activeSkillUse(room, ai, skill, { targetMode: () => [ai], ignoreTargets: true, ignoreCards: true });
  }
}
