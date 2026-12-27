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
import {
  AubreeEagleBinderWebCard,
  OutdoorActivityWebCard,
} from './Wave6ScoutingProSuite'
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

  return (
    <div className="space-y-7">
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
              Full Scoutbook Plus Binder, 21-Badge Eagle Readiness, Eagle Project Workbook, Rank Trail &amp; Camping Logs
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

      <ScoutbookPlusYouthWebCard
        key={`sb-${selectedKid}`}
        settings={data.settings}
        onSaveSettings={onSaveSettings}
        defaultScoutKey={selectedKid}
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

      <BoardOfReviewCoachAndEagleRefsWebCard
        key={`bor-${selectedKid}`}
        selectedKid={selectedKid}
        settings={data.settings}
        onSaveSettings={onSaveSettings}
      />

      <EaglePalmSimulatorWebCard
        key={`palms-${selectedKid}`}
        selectedKid={selectedKid}
        settings={data.settings}
        onSaveSettings={onSaveSettings}
      />

      <OaAndNationalOutdoorAwardsWebCard
        key={`oanoa-${selectedKid}`}
        selectedKid={selectedKid}
        settings={data.settings}
        onSaveSettings={onSaveSettings}
      />

      <CourtOfHonorRecognitionWebCard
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

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <CubScoutAdventuresAndEagle512728WebCard
          key={`e512-${selectedKid}`}
          settings={data.settings}
          onSaveSettings={onSaveSettings}
          defaultScoutKey={selectedKid}
        />
        <OutdoorActivityWebCard
          key={`out-${selectedKid}`}
          settings={data.settings}
          onSaveSettings={onSaveSettings}
          defaultScout={selectedKid}
        />
      </div>

      <CampoutFamilyPackingLoadoutWebCard
        settings={data.settings}
        onSaveSettings={onSaveSettings}
      />

      <CourtOfHonorPhotographicWebWall data={data} />
    </div>
  )
}
