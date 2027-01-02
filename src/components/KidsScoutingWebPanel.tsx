import { useState } from 'react'
import { Compass } from 'lucide-react'
import type { BootstrapData } from '../types'
import {
  type FamilyProfileSpec,
  AUBREE_STAR_TO_EAGLE_MILESTONES,
  CHASE_TRAIL_TO_FIRST_CLASS_MILESTONES,
  toggleDoneMilestoneId,
} from '../utils/familyPortability'
import { YouthAdvancementCard } from './FamilyPortabilityWidgets'
import {
  CourtOfHonorPhotographicWebWall,
  FrostedPill,
  PhotographicWebHero,
} from './Wave4PhotographicSuite'
import { AubreeEagleBinderWebCard } from './Wave6ScoutingProSuite'
import { ChaseScoutingRankWebCard } from './Wave10ProSuite'
import { ScoutbookPlusYouthWebCard } from './ScoutbookPlusYouthSuite'
import { CubScoutAdventuresAndEagle512728WebCard } from './Version4FlagshipSuite'
import { EagleProjectWorkbookAndThreePartBlueCardWebCard } from './Version50FlagshipSuite'
import { CampoutFamilyPackingLoadoutWebCard } from './Version52FlagshipSuite'
import { BoardOfReviewCoachAndEagleRefsWebCard } from './Version53FlagshipSuite'
import {
  CourtOfHonorRecognitionWebCard,
  EaglePalmSimulatorWebCard,
  OaAndNationalOutdoorAwardsWebCard,
} from './Version56FlagshipSuite'
import { CampoutDutyAndGrubPlannerWebCard } from './Version57FlagshipSuite'
import {
  EagleServiceProjectPlannerWebCard,
  KittatinnyOaAndServiceHoursWebCard,
} from './Version59FlagshipSuite'
import { HmsrSummerCampWeekPlannerWebCard } from './Version60FlagshipSuite'
import { YouthPositionOfResponsibilityTenureWebCard } from './Version61FlagshipSuite'
import { EagleCourtOfHonorAndBirthdayRunwayWebCard } from './Version62FlagshipSuite'
import { KidsMbcContactDirectoryWebCard } from './Version64FlagshipSuite'
import { WeatherTierCampoutPackingWebCard } from './Version65FlagshipSuite'
import {
  EagleBorMockDeckWebCard,
  KittatinnyLodge5DuesAndBrotherhoodWebCard,
} from './Version66FlagshipSuite'
import {
  KidsPamphletReadingProgressWebCard,
  KittatinnyLodge5PatchTradingWebCard,
} from './Version74FlagshipSuite'
import { YouthEagleTimelinePosterWebCard } from './Version80FlagshipSuite'
import {
  BlueGoldAndCohPotluckSignupWebCard,
  CampoutGrubmasterCostSplitterWebCard,
  PatrolDutchOvenRecipeScalerWebCard,
  TrailFoodCalorieWeightAndBearBagWebCard,
} from './Version84FlagshipSuite'

interface KidsScoutingWebPanelProps {
  data: BootstrapData
  activeProfile: FamilyProfileSpec
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}

export function KidsScoutingWebPanel({
  data,
  activeProfile,
  onSaveSettings,
}: KidsScoutingWebPanelProps) {
  const [selectedKid, setSelectedKid] = useState<'aubree' | 'chase'>(
    activeProfile.id === 'chase' ? 'chase' : 'aubree'
  )
  const [kidsSection, setKidsSection] = useState<'binder' | 'eagle' | 'oa_outdoor' | 'coh'>(
    'binder'
  )

  return (
    <div className="space-y-6">
      <PhotographicWebHero photoSrc="./media/photo_trail_compass.jpg" minHeightClass="min-h-[180px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <FrostedPill>SCOUTING AMERICA · YOUTH ADVANCEMENT</FrostedPill>
          <FrostedPill gold={false}>Hawk Mountain Council #528</FrostedPill>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5">
              <Compass className="w-6 h-6 text-gold-300" />
              Aubree &amp; Chase Scouting
            </h1>
            <p className="text-xs sm:text-sm text-forest-100/90 mt-1">
              Scoutbook Plus Binder &amp; Editable Totals, Eagle Path, Kittatinny Lodge #5 OA &amp; Court of Honor
            </p>
          </div>
          <div className="inline-flex p-1 rounded-full backdrop-blur-md bg-black/48 border border-white/20">
            <button
              type="button"
              onClick={() => setSelectedKid('aubree')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all ${
                selectedKid === 'aubree'
                  ? 'bg-gold-500 text-forest-950 shadow'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              Aubree (Star → Eagle)
            </button>
            <button
              type="button"
              onClick={() => setSelectedKid('chase')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all ${
                selectedKid === 'chase'
                  ? 'bg-gold-500 text-forest-950 shadow'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              Chase (Trail to Eagle)
            </button>
          </div>
        </div>
      </PhotographicWebHero>

      {/* Clean 4-Section Pill Switcher */}
      <div className="inline-flex p-1 rounded-2xl surface-card flex-wrap gap-1">
        {(
          [
            ['binder', 'Binder & Totals'],
            ['eagle', 'Eagle & Ranks'],
            ['oa_outdoor', 'OA & Outdoor'],
            ['coh', 'Court of Honor'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setKidsSection(key)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              kidsSection === key
                ? 'bg-forest-800 text-white shadow-xs'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {kidsSection === 'binder' && (
        <div className="space-y-6">
          <YouthEagleTimelinePosterWebCard
            key={`poster-b-${selectedKid}`}
            selectedKid={selectedKid}
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <ScoutbookPlusYouthWebCard
            key={`sb-${selectedKid}`}
            settings={data.settings}
            onSaveSettings={onSaveSettings}
            defaultScoutKey={selectedKid}
          />

          <KidsPamphletReadingProgressWebCard
            key={`pam-${selectedKid}`}
            selectedKid={selectedKid}
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <YouthPositionOfResponsibilityTenureWebCard
            key={`por-b-${selectedKid}`}
            settings={data.settings}
            onSaveSettings={onSaveSettings}
            defaultYouthId={selectedKid}
          />

          <KittatinnyOaAndServiceHoursWebCard
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />
        </div>
      )}

      {kidsSection === 'eagle' && (
        <div className="space-y-6">
          <YouthEagleTimelinePosterWebCard
            key={`poster-e-${selectedKid}`}
            selectedKid={selectedKid}
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <AubreeEagleBinderWebCard
              key={`eb-${selectedKid}`}
              settings={data.settings}
              onSaveSettings={onSaveSettings}
              defaultScoutKey={selectedKid}
            />

            {selectedKid === 'chase' ? (
              <ChaseScoutingRankWebCard settings={data.settings} onSaveSettings={onSaveSettings} />
            ) : (
              <YouthAdvancementCard
                title="Aubree · Star → Life → Eagle Milestones"
                subtitle="Scouting America Life Rank requirements & Eagle Service Project milestones"
                milestones={AUBREE_STAR_TO_EAGLE_MILESTONES}
                donePipe={data.settings.aubreeAdvancementDonePipe}
                onToggleMilestone={async (id) => {
                  await onSaveSettings({
                    aubreeAdvancementDonePipe: toggleDoneMilestoneId(
                      data.settings.aubreeAdvancementDonePipe,
                      id
                    ),
                  })
                }}
              />
            )}
          </div>

          {selectedKid === 'chase' && (
            <YouthAdvancementCard
              title="Chase · Trail to First Class Skills"
              subtitle="Scouting America Scout, Tenderfoot, Second Class & First Class skills"
              milestones={CHASE_TRAIL_TO_FIRST_CLASS_MILESTONES}
              donePipe={data.settings.chaseAdvancementDonePipe}
              onToggleMilestone={async (id) => {
                await onSaveSettings({
                  chaseAdvancementDonePipe: toggleDoneMilestoneId(
                    data.settings.chaseAdvancementDonePipe,
                    id
                  ),
                })
              }}
            />
          )}

          <YouthPositionOfResponsibilityTenureWebCard
            key={`por-e-${selectedKid}`}
            settings={data.settings}
            onSaveSettings={onSaveSettings}
            defaultYouthId={selectedKid}
          />

          <EagleCourtOfHonorAndBirthdayRunwayWebCard
            key={`runway-${selectedKid}`}
            settings={data.settings}
            onSaveSettings={onSaveSettings}
            defaultYouth={selectedKid}
          />

          <KidsMbcContactDirectoryWebCard
            key={`mbc-${selectedKid}`}
            settings={data.settings}
            onSaveSettings={onSaveSettings}
            defaultYouthKey={selectedKid}
          />

          <EagleServiceProjectPlannerWebCard
            key={`epw-${selectedKid}`}
            settings={data.settings}
            onSaveSettings={onSaveSettings}
            defaultYouthId={selectedKid}
          />

          <EaglePalmSimulatorWebCard
            key={`palms-${selectedKid}`}
            selectedKid={selectedKid}
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <EagleProjectWorkbookAndThreePartBlueCardWebCard
            key={`wb-${selectedKid}`}
            meritBadges={data.meritBadges}
            scoutProgress={data.scoutProgress}
            settings={data.settings}
            defaultScoutKey={selectedKid}
            showBlueCardStudio={false}
            onSaveSettings={onSaveSettings}
          />

          <EagleBorMockDeckWebCard
            key={`bor-mock-${selectedKid}`}
            selectedKid={selectedKid}
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <BoardOfReviewCoachAndEagleRefsWebCard
            key={`bor-${selectedKid}`}
            selectedKid={selectedKid}
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <CubScoutAdventuresAndEagle512728WebCard
            key={`e512-${selectedKid}`}
            settings={data.settings}
            onSaveSettings={onSaveSettings}
            defaultScoutKey={selectedKid}
          />
        </div>
      )}

      {kidsSection === 'oa_outdoor' && (
        <div className="space-y-6">
          <PatrolDutchOvenRecipeScalerWebCard
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <CampoutGrubmasterCostSplitterWebCard
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <TrailFoodCalorieWeightAndBearBagWebCard
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <KittatinnyLodge5DuesAndBrotherhoodWebCard
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <KittatinnyLodge5PatchTradingWebCard
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <HmsrSummerCampWeekPlannerWebCard
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <KittatinnyOaAndServiceHoursWebCard
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <OaAndNationalOutdoorAwardsWebCard
            key={`oanoa-${selectedKid}`}
            selectedKid={selectedKid}
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <CampoutDutyAndGrubPlannerWebCard
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <WeatherTierCampoutPackingWebCard
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <CampoutFamilyPackingLoadoutWebCard
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />
        </div>
      )}

      {kidsSection === 'coh' && (
        <div className="space-y-6">
          <BlueGoldAndCohPotluckSignupWebCard
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <CourtOfHonorRecognitionWebCard
            settings={data.settings}
            onSaveSettings={onSaveSettings}
          />

          <CourtOfHonorPhotographicWebWall data={data} />
        </div>
      )}
    </div>
  )
}

