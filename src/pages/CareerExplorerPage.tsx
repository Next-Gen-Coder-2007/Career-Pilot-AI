import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Search } from 'lucide-react';
import { CAREER_ROLES } from '@/lib/career-data';
import { useCareerPilot } from '@/context/CareerPilotContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/empty-state';
import { InteractiveSurface } from '@/components/ui/motion-primitives';

export function CareerExplorerPage() {
  const navigate = useNavigate();
  const { targetRoleSlug, setTargetRoleSlug } = useCareerPilot();
  const [query, setQuery] = useState('');

  const filteredRoles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CAREER_ROLES;
    return CAREER_ROLES.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.competencies.some((c) => c.skillName.toLowerCase().includes(q))
    );
  }, [query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#18181B]">
            Technology Career Explorer
          </h2>
          <p className="mt-1 text-sm text-[#71717A]">
            Compare competency requirements across 10 core engineering and data roles.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search roles or skills..."
            aria-label="Search career roles"
            className="pl-9"
          />
        </div>
      </div>

      {filteredRoles.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching career roles"
          description={`No roles or competencies matched "${query}". Try searching for Python, React, Cloud, or Security.`}
          actionLabel="Clear Search"
          onAction={() => setQuery('')}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredRoles.map((role) => {
            const isSelected = role.slug === targetRoleSlug;
            return (
              <InteractiveSurface key={role.slug}>
                <Card
                  className={
                    isSelected
                      ? 'h-full border-[#635BFF] ring-2 ring-[#635BFF]/20'
                      : 'h-full transition-colors hover:border-[#635BFF]/40'
                  }
                >
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle>{role.title}</CardTitle>
                    <Badge variant={role.demandLevel === 'very_high' ? 'primary' : 'default'}>
                      {role.demandLevel === 'very_high' ? 'Very High Demand' : 'High Demand'}
                    </Badge>
                  </div>
                  <CardDescription className="line-clamp-2">{role.summary}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {role.competencies.map((c) => (
                      <Badge key={c.skillName} variant="default">
                        {c.skillName}
                      </Badge>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    {isSelected ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="w-full"
                        onClick={() => navigate('/roadmap')}
                      >
                        <Check className="h-4 w-4 text-[#16A34A]" /> Active Target · View Roadmap
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        className="w-full"
                        onClick={() => setTargetRoleSlug(role.slug)}
                      >
                        Set as Target Role
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
              </InteractiveSurface>
            );
          })}
        </div>
      )}
    </div>
  );
}
