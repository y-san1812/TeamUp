import { useState, useEffect } from 'react';
import { BarChart3, CheckSquare, Users, Plus, Trash2, Loader2, Crown } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { 
  getTeamTasks, 
  createTeamTask, 
  updateTaskCompletion,
  subscribeToTeamTasks,
  TeamTask
} from '@/services/firestore';
import { toast } from 'sonner';

interface TeamProgressPanelProps {
  teamId: string;
  members: { userId: string; role: string; userName?: string }[];
  isLeader: boolean;
  onClose: () => void;
}

const TeamProgressPanel = ({ teamId, members, isLeader, onClose }: TeamProgressPanelProps) => {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<TeamTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!teamId) return;
    
    const unsubscribe = subscribeToTeamTasks(teamId, (teamTasks) => {
      setTasks(teamTasks);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [teamId]);

  const handleAddTask = async () => {
    if (!newTaskTitle.trim() || selectedMembers.length === 0) {
      toast.error('Please enter a task and select at least one member');
      return;
    }

    setAdding(true);
    try {
      await createTeamTask(teamId, {
        title: newTaskTitle.trim(),
        assignedTo: selectedMembers,
        completed: false
      });
      setNewTaskTitle('');
      setSelectedMembers([]);
      toast.success('Task added');
    } catch (error: any) {
      toast.error(error.message || 'Failed to add task');
    }
    setAdding(false);
  };

  const handleToggleTask = async (task: TeamTask) => {
    if (!user) return;
    
    // Check if user is assigned to this task or is leader
    if (!task.assignedTo.includes(user.uid) && !isLeader) {
      toast.error('You can only complete tasks assigned to you');
      return;
    }

    try {
      await updateTaskCompletion(task.id, !task.completed, user.uid);
    } catch (error: any) {
      toast.error(error.message || 'Failed to update task');
    }
  };

  const toggleMemberSelection = (memberId: string) => {
    setSelectedMembers(prev => 
      prev.includes(memberId) 
        ? prev.filter(id => id !== memberId)
        : [...prev, memberId]
    );
  };

  // Calculate progress
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.completed).length;
  const overallProgress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Calculate member-wise progress
  const memberProgress = members.map(member => {
    const memberTasks = tasks.filter(t => t.assignedTo.includes(member.userId));
    const memberCompleted = memberTasks.filter(t => t.completed).length;
    return {
      ...member,
      total: memberTasks.length,
      completed: memberCompleted,
      progress: memberTasks.length > 0 ? Math.round((memberCompleted / memberTasks.length) * 100) : 0
    };
  });

  // Filter tasks for current user (member view)
  const myTasks = !isLeader && user 
    ? tasks.filter(t => t.assignedTo.includes(user.uid))
    : tasks;

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-primary/10">
            <BarChart3 className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h2 className="font-display font-bold text-xl text-foreground">Team Progress</h2>
            <p className="text-muted-foreground text-sm">
              {isLeader ? 'Manage tasks and track progress' : 'View team progress'}
            </p>
          </div>
        </div>
        <button onClick={onClose} className="btn-secondary">
          Back to Team
        </button>
      </div>

      {/* Overall Progress Graph */}
      <div className="card-base p-6">
        <h3 className="font-display font-bold text-lg text-foreground mb-4">Overall Project Progress</h3>
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <div className="h-4 bg-secondary rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-primary to-primary/80 rounded-full transition-all duration-500"
                style={{ width: `${overallProgress}%` }}
              />
            </div>
          </div>
          <span className="text-2xl font-bold text-primary">{overallProgress}%</span>
        </div>
        <p className="text-sm text-muted-foreground mt-2">
          {completedTasks} of {totalTasks} tasks completed
        </p>
      </div>

      {/* Member-wise Progress */}
      <div className="card-base p-6">
        <h3 className="font-display font-bold text-lg text-foreground mb-4 flex items-center gap-2">
          <Users className="w-5 h-5 text-primary" />
          Member-wise Progress
        </h3>
        <div className="space-y-4">
          {memberProgress.map(member => (
            <div key={member.userId} className="flex items-center gap-4">
              <div className="w-32 flex items-center gap-2">
                <img
                  src={`https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(member.userName || 'User')}`}
                  alt={member.userName}
                  className="w-8 h-8 rounded-full"
                />
                <span className="text-sm font-medium truncate">{member.userName || 'User'}</span>
              </div>
              <div className="flex-1">
                <div className="h-3 bg-secondary rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-accent to-accent/80 rounded-full transition-all duration-500"
                    style={{ width: `${member.progress}%` }}
                  />
                </div>
              </div>
              <span className="text-sm font-medium text-muted-foreground w-20 text-right">
                {member.completed}/{member.total} ({member.progress}%)
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Role Assignment (Leader Only) */}
      {isLeader && (
        <div className="card-base p-6">
          <h3 className="font-display font-bold text-lg text-foreground mb-4 flex items-center gap-2">
            <Crown className="w-5 h-5 text-accent" />
            Assign New Task
          </h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Task Title
              </label>
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Enter task description..."
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Assign to Members (can select multiple)
              </label>
              <div className="flex flex-wrap gap-2">
                {members.map(member => (
                  <button
                    key={member.userId}
                    onClick={() => toggleMemberSelection(member.userId)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                      selectedMembers.includes(member.userId)
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                    }`}
                  >
                    {member.userName || 'User'}
                    {member.role && <span className="text-xs opacity-75 ml-1">({member.role})</span>}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={handleAddTask}
              disabled={adding || !newTaskTitle.trim() || selectedMembers.length === 0}
              className="btn-primary flex items-center gap-2"
            >
              {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Add Task
            </button>
          </div>
        </div>
      )}

      {/* Task List */}
      <div className="card-base p-6">
        <h3 className="font-display font-bold text-lg text-foreground mb-4 flex items-center gap-2">
          <CheckSquare className="w-5 h-5 text-primary" />
          {isLeader ? 'All Tasks' : 'My Tasks'}
        </h3>
        
        {myTasks.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            {isLeader ? 'No tasks created yet. Add a task above to get started.' : 'No tasks assigned to you yet.'}
          </p>
        ) : (
          <div className="space-y-3">
            {myTasks.map(task => {
              const canCheck = isLeader || (user && task.assignedTo.includes(user.uid));
              const assignedNames = task.assignedTo.map(uid => 
                members.find(m => m.userId === uid)?.userName || 'Unknown'
              );

              return (
                <div 
                  key={task.id} 
                  className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${
                    task.completed 
                      ? 'bg-primary/5 border-primary/20' 
                      : 'bg-secondary/30 border-border'
                  }`}
                >
                  <button
                    onClick={() => handleToggleTask(task)}
                    disabled={!canCheck}
                    className={`w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all ${
                      task.completed
                        ? 'bg-primary border-primary text-primary-foreground'
                        : canCheck
                          ? 'border-muted-foreground hover:border-primary'
                          : 'border-muted-foreground/30 cursor-not-allowed'
                    }`}
                  >
                    {task.completed && <CheckSquare className="w-4 h-4" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium ${task.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                      {task.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Assigned to: {assignedNames.join(', ')}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default TeamProgressPanel;
