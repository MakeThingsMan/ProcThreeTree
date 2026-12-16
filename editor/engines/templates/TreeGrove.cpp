#include "TreeGrove.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/SceneComponent.h"
#include "Engine/Light.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"
#include "Engine/World.h"
#include "InputCoreTypes.h"
#include "Kismet/KismetMaterialLibrary.h"
#include "Materials/MaterialParameterCollection.h"
#include "Modules/ModuleManager.h"

IMPLEMENT_MODULE(FDefaultModuleImpl, TreeGrove)

ATreeGroveDirector::ATreeGroveDirector()
{
    SetRootComponent(CreateDefaultSubobject<USceneComponent>(TEXT("Root")));
    Logic = CreateDefaultSubobject<UTreeGroveLogic>(TEXT("Logic"));
}

UTreeGroveLogic::UTreeGroveLogic()
{
    PrimaryComponentTick.bCanEverTick = true;
}

void UTreeGroveLogic::Place()
{
    Game = FTreeProgram();
    Trees.Reset();
    CurrentLevels.Init(-1, Programs.Num());
    for (int32 Slot : TreeSlots) Trees.Add(Slot);
    if (Programs.Num() != TREEGEN_COUNT || Poses.Num() != Programs.Num() * 10) return;
    Game.Actors.resize(Programs.Num());
    for (int32 I = 0; I < Programs.Num(); ++I)
    {
        Game.Actors[I].Program = Programs[I];
        // Seeded random values vary by object ID.
        if (Ids.IsValidIndex(I)) Game.Actors[I].Id = TCHAR_TO_UTF8(*Ids[I]);
        for (int J = 0; J < 10; ++J) Game.Actors[I].Pose[J] = Poses[I * 10 + J];
    }
    Sync(true);
}

void UTreeGroveLogic::BeginPlay()
{
    Super::BeginPlay();
    Place();
}

void UTreeGroveLogic::TickComponent(float Seconds, ELevelTick TickType, FActorComponentTickFunction* TickFunction)
{
    Super::TickComponent(Seconds, TickType, TickFunction);
    Advance(Seconds);
}

void UTreeGroveLogic::Advance(float Seconds)
{
    static const TArray<FKey> Codes = { KEY_CODES };
    APlayerController* Player = GetWorld()->GetFirstPlayerController();
    // Unreal's stand-in player is a grey ball at the origin.
    if (Player && Player->GetPawn() && !Player->GetPawn()->IsHidden()) Player->GetPawn()->SetActorHiddenInGame(true);
    for (int32 I = 0; I < Codes.Num(); ++I)
    {
        Game.Keys[I] = Player && Player->IsInputKeyDown(Codes[I]);
        Game.Down[I] = Player && Player->WasInputKeyJustPressed(Codes[I]);
        Game.Up[I] = Player && Player->WasInputKeyJustReleased(Codes[I]);
    }
    Game.Advance(Seconds);
    Sync(false);
}

void UTreeGroveLogic::Sync(bool All)
{
    if (Slots.Num() != Parts.Num() || Game.Actors.empty()) return;
    AActor* View = EditorView.Get();
    TArray<int32, TInlineAllocator<8>> Zones;
    for (int32 Z = 0; Z < WindSlots.Num() && Z < WindFields.Num() && Zones.Num() < 8; ++Z)
    {
        const int32 Slot = WindSlots[Z];
        if (Slot >= 0 && Slot < static_cast<int32>(Game.Actors.size()) && Game.Actors[Slot].Pose[9])
            Zones.Add(Z);
    }
    if (GrassWind)
    {
        // Grass bends in its material, in Studio coordinates.
        for (int32 N = 0; N < Zones.Num(); ++N)
        {
            const double* W = Game.Actors[WindSlots[Zones[N]]].Pose;
            const FVector4& Field = WindFields[Zones[N]];
            UKismetMaterialLibrary::SetVectorParameterValue(this, GrassWind, *FString::Printf(TEXT("Zone%d"), N),
                FLinearColor(W[0], W[1], W[2], Field.X * W[6]));
            UKismetMaterialLibrary::SetVectorParameterValue(this, GrassWind, *FString::Printf(TEXT("Gust%d"), N),
                FLinearColor(FMath::Cos(W[4]) * Field.Y, -FMath::Sin(W[4]) * Field.Y, Field.Z, Field.W));
        }
        UKismetMaterialLibrary::SetVectorParameterValue(this, GrassWind, TEXT("State"),
            FLinearColor(Game.Clock, All ? 0 : Zones.Num(), 0, 0));
    }
    for (int32 I = 0; I < Parts.Num(); ++I)
    {
        const int32 Slot = Slots[I];
        AActor* Part = Parts[I].Get();
        if (!IsValid(Part) || Slot < 0 || Slot >= static_cast<int32>(Game.Actors.size())) continue;
        const auto& State = Game.Actors[Slot];
        const double* P = State.Pose;
        if (Slot == ActiveLens && P[9]) View = Part;
        const bool Sway = !All && !WindSlots.IsEmpty() && Trees.Contains(Slot);
        if (!All && !State.Dirty && !Sway) continue;
        // Interchange maps Y-up to Z-up. Reflect rotation axes for the handedness change.
        FQuat Q = FQuat(FVector::ForwardVector, -P[3]) * FQuat(FVector::UpVector, -P[4])
            * FQuat(FVector::RightVector, -P[5]);
        const bool Optical = Part->IsA<ACameraActor>() || Part->IsA<ALight>();
        if (Optical) Q *= FQuat(FVector::UpVector, -HALF_PI);
        if (Sway)
        {
            const double Phase = Game.Clock * 1.7 + P[0] * 0.17 + P[2] * 0.11;
            FVector Flow = FVector::ZeroVector;
            for (int32 Z : Zones)
            {
                const double* W = Game.Actors[WindSlots[Z]].Pose;
                const FVector4& Field = WindFields[Z];
                double Force = Field.Y;
                if (Field.X > 0)
                    Force *= 1.0 - FMath::SmoothStep(0.0, Field.X * W[6],
                        FVector(P[0]-W[0], P[1]-W[1], P[2]-W[2]).Size());
                if (Field.W > 0) Force *= 1.0 + 0.24 * FMath::Sin(Game.Clock * Field.W + Phase);
                Flow += FVector(FMath::Cos(W[4]), -FMath::Sin(W[4]), 0) * Force *
                    (FMath::Sin(Phase) + 0.1 * Field.Z * FMath::Sin(Phase * 4));
            }
            Q = FQuat::FindBetweenNormals(FVector::UpVector, (FVector::UpVector + Flow * 0.025).GetSafeNormal()) * Q;
        }
        Part->SetActorTransform(FTransform(Q, FVector(P[0], P[2], P[1]) * 100,
            Optical ? FVector::OneVector : FVector(P[6], P[8], P[7])));
        if ((All || State.Dirty) && (!Detail.IsValidIndex(I) || Detail[I] < 0))
        {
            Part->SetActorHiddenInGame(!P[9]);
            if (Part->GetRootComponent()) Part->GetRootComponent()->SetVisibility(P[9] != 0, true);
        }
    }
    const auto* Camera = Cast<ACameraActor>(View);
    const auto* Lens = Camera ? Camera->GetCameraComponent() : nullptr;
    int32 Width = 0, Height = 0;
    if (auto* Player = GetWorld()->GetFirstPlayerController()) Player->GetViewportSize(Width, Height);
    for (int32 I = 0; I < Detail.Num() && I < Parts.Num(); ++I)
    {
        const int32 Slot = Slots[I];
        AActor* Part = Parts[I].Get();
        if (Detail[I] < 0 || !IsValid(Part) || Slot >= static_cast<int32>(Game.Actors.size()) || !Thresholds.IsValidIndex(Slot) ||
            !CurrentLevels.IsValidIndex(Slot)) continue;
        const auto& State = Game.Actors[Slot];
        const FVector4& T = Thresholds[Slot];
        int32 Level = 0;
        if (Lens && Width > 0)
        {
            const double Depth = FVector::DotProduct(Part->GetActorLocation() - Lens->GetComponentLocation(),
                Lens->GetForwardVector());
            const double Span = Lens->ProjectionMode == ECameraProjectionMode::Orthographic ?
                Lens->OrthoWidth : 2.0 * FMath::Max(1.0, Depth) * FMath::Tan(FMath::DegreesToRadians(Lens->FieldOfView * 0.5));
            const double Pixels = T.X * State.Pose[7] * Width / FMath::Max(1.0, Span);
            const double Band = 1.0 + T.W / 100;
            const int32 Old = CurrentLevels[Slot];
            Level = Pixels >= T.Y * (Old > 0 ? Band : 1.0) ? 0 :
                Pixels >= T.Z * (Old > 1 ? Band : 1.0) ? 1 : 2;
        }
        CurrentLevels[Slot] = Level;
        const bool Visible = State.Pose[9] && Detail[I] == Level;
        if (Part->IsHidden() == Visible || All)
        {
            Part->SetActorHiddenInGame(!Visible);
            if (Part->GetRootComponent()) Part->GetRootComponent()->SetVisibility(Visible, true);
        }
    }
    for (auto& State : Game.Actors) State.Dirty = false;
    if (IsValid(View) && GetWorld()->IsGameWorld())
        if (auto* Player = GetWorld()->GetFirstPlayerController())
            if (Player->GetViewTarget() != View) Player->SetViewTarget(View);
}
